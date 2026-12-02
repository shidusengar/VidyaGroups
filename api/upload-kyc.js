import {
  assertAllowedOrigin,
  checkUploadRateLimit,
  hasVercelBlobCredentials,
  parseImageDataUrl,
  putBlobAdaptive,
} from './_blobUtils.js';

const ALLOWED_KINDS = new Set([
  'student-photo',
  'aadhaar-front',
  'aadhaar-back',
  'guardian-id',
  'college-id',
  'payment-proof',
  'complaint-photo',
]);

export async function POST(request) {
  try {
    assertAllowedOrigin(request);
    checkUploadRateLimit(request);

    if (!hasVercelBlobCredentials()) {
      return Response.json({
        stored: 'inline',
        fallback: true,
        reason: 'Vercel Blob environment token not configured.',
      });
    }

    const body = await request.json();
    const scopePrefix = body?.scope === 'hostel' ? 'vidya-hostel' : 'vidya-library';
    const kind = ALLOWED_KINDS.has(body?.kind) ? body.kind : 'kyc-doc';
    const { contentType, ext, buffer } = parseImageDataUrl(body?.dataUrl);

    const uniquePart = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const pathname = `${scopePrefix}/${kind}/${uniquePart}.${ext}`;
    const { blob, access } = await putBlobAdaptive(pathname, buffer, contentType);

    return Response.json({
      stored: 'vercel-blob',
      access,
      url: blob.url,
      pathname: blob.pathname,
    });
  } catch (err) {
    const message = err?.message || 'Unable to upload image.';
    let status = 500;
    if (message.startsWith('ORIGIN_FORBIDDEN')) {
      status = 403;
    } else if (message.startsWith('RATE_LIMIT')) {
      status = 429;
    } else if (
      message.includes('Unsupported') ||
      message.includes('Missing') ||
      message.includes('Empty') ||
      message.includes('exceeds')
    ) {
      status = 400;
    }
    return Response.json({ error: message }, { status });
  }
}
