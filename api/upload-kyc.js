import {
  hasVercelBlobCredentials,
  parseImageDataUrl,
  putBlobAdaptive,
} from './_blobUtils.js';

const ALLOWED_KINDS = new Set([
  'student-photo',
  'aadhaar-front',
  'aadhaar-back',
  'payment-proof',
]);

export async function POST(request) {
  try {
    if (!hasVercelBlobCredentials()) {
      return Response.json({
        stored: 'inline',
        fallback: true,
        reason: 'Vercel Blob environment token not configured.',
      });
    }

    const body = await request.json();
    const kind = ALLOWED_KINDS.has(body?.kind) ? body.kind : 'kyc-doc';
    const { contentType, ext, buffer } = parseImageDataUrl(body?.dataUrl);

    const uniquePart = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const pathname = `vidya-library/${kind}/${uniquePart}.${ext}`;
    const { blob, access } = await putBlobAdaptive(pathname, buffer, contentType);

    return Response.json({
      stored: 'vercel-blob',
      access,
      url: blob.url,
      pathname: blob.pathname,
    });
  } catch (err) {
    const message = err?.message || 'Unable to upload image.';
    const status = message.includes('Unsupported') || message.includes('Missing') || message.includes('exceeds')
      ? 400
      : 500;
    return Response.json({ error: message }, { status });
  }
}
