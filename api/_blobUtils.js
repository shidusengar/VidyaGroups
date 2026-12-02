import { put } from '@vercel/blob';

const ADMIN_EMAIL = 'vidyalibrary2026@gmail.com';
const FIREBASE_API_KEY =
  process.env.VITE_FIREBASE_API_KEY ||
  process.env.FIREBASE_WEB_API_KEY ||
  'AIzaSyCKgLujnUNf2INQXrYEgLXNGu8AbI9ck6Y';
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_EXACT_HOSTS = new Set([
  'vidyagroups.in',
  'www.vidyagroups.in',
  'admin.vidyagroups.in',
  'localhost',
  '127.0.0.1',
]);

const uploadRateMap = new Map();

function isAllowedHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return false;
  return ALLOWED_EXACT_HOSTS.has(host) || host.endsWith('.vercel.app');
}

export function assertAllowedOrigin(request) {
  const origin = request.headers.get('origin') || '';
  const referer = request.headers.get('referer') || '';
  const candidate = origin || referer;
  if (!candidate) return;
  try {
    const parsed = new URL(candidate);
    if (!isAllowedHost(parsed.hostname)) {
      throw new Error('ORIGIN_FORBIDDEN: Origin not allowed.');
    }
  } catch (err) {
    if (String(err?.message || '').startsWith('ORIGIN_FORBIDDEN')) {
      throw err;
    }
    throw new Error('ORIGIN_FORBIDDEN: Invalid request origin.', { cause: err });
  }
}

export function checkUploadRateLimit(
  request,
  { maxRequests = 20, windowMs = 10 * 60 * 1000 } = {}
) {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const clientIp =
    forwarded.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  const now = Date.now();
  const cutoff = now - windowMs;

  if (uploadRateMap.size > 500) {
    for (const [key, timestamps] of uploadRateMap.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        uploadRateMap.delete(key);
      } else {
        uploadRateMap.set(key, fresh);
      }
    }
  }

  const prev = (uploadRateMap.get(clientIp) || []).filter((ts) => ts > cutoff);
  if (prev.length >= maxRequests) {
    throw new Error('RATE_LIMIT: Too many upload requests. Please wait a few minutes.');
  }
  prev.push(now);
  uploadRateMap.set(clientIp, prev);
}

export function hasVercelBlobCredentials() {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID)
  );
}

export function isVercelBlobUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.endsWith('.blob.vercel-storage.com')
    );
  } catch {
    return false;
  }
}

export function isAllowedVidyaBlobUrl(rawUrl) {
  if (!isVercelBlobUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.pathname.startsWith('/vidya-library/') ||
      parsed.pathname.startsWith('/vidya-hostel/')
    );
  } catch {
    return false;
  }
}

export function isPrivateVercelBlobUrl(rawUrl) {
  return isVercelBlobUrl(rawUrl) && rawUrl.includes('.private.blob.vercel-storage.com');
}

function hasValidImageMagicBytes(buffer, contentType) {
  if (contentType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (contentType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw new Error('Missing image payload.');
  }
  const match = dataUrl.match(
    /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i
  );
  if (!match) {
    throw new Error('Unsupported image format. Please upload JPG, PNG, or WEBP.');
  }
  const rawMime = match[1].toLowerCase();
  const contentType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) {
    throw new Error('Empty image file.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds 2 MB compressed upload limit.');
  }
  if (!hasValidImageMagicBytes(buffer, contentType)) {
    throw new Error('Unsupported or spoofed image binary signature.');
  }
  const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  return { contentType, ext, buffer };
}

let cachedDetectedAccess = null;

/**
 * Uploads a buffer to Vercel Blob, automatically adapting whether the user's
 * linked Blob Store was provisioned as 'private' or 'public'.
 */
export async function putBlobAdaptive(pathname, buffer, contentType) {
  const order =
    cachedDetectedAccess === 'public'
      ? ['public', 'private']
      : cachedDetectedAccess === 'private'
        ? ['private', 'public']
        : ['private', 'public'];

  let lastError = null;
  for (const access of order) {
    try {
      const blob = await put(pathname, buffer, {
        access,
        contentType,
        addRandomSuffix: true,
      });
      cachedDetectedAccess = access;
      return { blob, access };
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '').toLowerCase();
      const isAccessMismatch =
        msg.includes('access') || msg.includes('private') || msg.includes('public');
      if (cachedDetectedAccess && !isAccessMismatch) {
        throw err;
      }
    }
  }
  throw lastError || new Error('Failed to upload image to Vercel Blob.');
}

export async function verifyFirebaseAdminRequest(request) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    throw new Error('Missing authentication token.');
  }
  const apiKey = FIREBASE_API_KEY || process.env.FIREBASE_WEB_API_KEY || '';
  if (!apiKey) {
    throw new Error('Firebase API key not configured on server.');
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    }
  );
  if (!res.ok) {
    throw new Error('Invalid or expired admin session.');
  }
  const data = await res.json();
  const user = Array.isArray(data?.users) ? data.users[0] : null;
  if (!user || user.disabled === true || String(user.email || '').toLowerCase() !== ADMIN_EMAIL) {
    throw new Error('Admin access denied.');
  }
  return user;
}
