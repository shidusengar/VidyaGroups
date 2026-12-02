import { get } from '@vercel/blob';
import {
  hasVercelBlobCredentials,
  isAllowedVidyaBlobUrl,
  isPrivateVercelBlobUrl,
  verifyFirebaseAdminRequest,
} from './_blobUtils.js';

export async function GET(request) {
  try {
    await verifyFirebaseAdminRequest(request);

    if (!hasVercelBlobCredentials()) {
      return Response.json({ error: 'Vercel Blob is not configured.' }, { status: 503 });
    }

    const reqUrl = new URL(request.url);
    const targetUrl = reqUrl.searchParams.get('url') || '';
    if (!isAllowedVidyaBlobUrl(targetUrl)) {
      return Response.json({ error: 'Invalid blob URL.' }, { status: 400 });
    }

    const access = isPrivateVercelBlobUrl(targetUrl) ? 'private' : 'public';
    const result = await get(targetUrl, { access });
    if (!result || result.statusCode === 304 || !result.stream) {
      return new Response('File not found', { status: 404 });
    }

    return new Response(result.stream, {
      status: 200,
      headers: {
        'Content-Type': result.blob.contentType || 'image/jpeg',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    const msg = err?.message || 'Failed to read blob file.';
    const status =
      msg.includes('token') || msg.includes('session') || msg.includes('denied')
        ? 401
        : 500;
    return Response.json({ error: msg }, { status });
  }
}
