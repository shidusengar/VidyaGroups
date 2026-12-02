import { del } from '@vercel/blob';
import {
  hasVercelBlobCredentials,
  isAllowedVidyaBlobUrl,
  verifyFirebaseAdminRequest,
} from './_blobUtils.js';

export async function POST(request) {
  try {
    await verifyFirebaseAdminRequest(request);

    if (!hasVercelBlobCredentials()) {
      return Response.json({ deleted: 0, skipped: true });
    }

    const body = await request.json();
    const urls = Array.isArray(body?.urls)
      ? body.urls.filter((u) => isAllowedVidyaBlobUrl(u))
      : [];

    if (urls.length === 0) {
      return Response.json({ deleted: 0 });
    }

    await del(urls);
    return Response.json({ deleted: urls.length });
  } catch (err) {
    const msg = err?.message || 'Failed to delete blob files.';
    const status =
      msg.includes('token') || msg.includes('session') || msg.includes('denied')
        ? 401
        : 500;
    return Response.json({ error: msg }, { status });
  }
}
