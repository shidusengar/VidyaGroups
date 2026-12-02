import { useEffect, useState } from 'react';
import { getLibraryAdminToken } from '../services/libraryStore';
import { isPrivateBlobUrl } from '../utils/imageUpload';

const MAX_CACHE_ITEMS = 80;
const privateBlobUrlCache = new Map();
const inFlightRequests = new Map();

function fetchPrivateBlobObjectUrl(src) {
  if (privateBlobUrlCache.has(src)) {
    return Promise.resolve(privateBlobUrlCache.get(src));
  }
  if (inFlightRequests.has(src)) {
    return inFlightRequests.get(src);
  }

  const reqPromise = (async () => {
    const token = await getLibraryAdminToken();
    if (!token) throw new Error('Admin login required');

    const res = await fetch(`/api/kyc-file?url=${encodeURIComponent(src)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);

    if (privateBlobUrlCache.size >= MAX_CACHE_ITEMS) {
      const oldestKey = privateBlobUrlCache.keys().next().value;
      const oldestUrl = privateBlobUrlCache.get(oldestKey);
      privateBlobUrlCache.delete(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
    }
    privateBlobUrlCache.set(src, objUrl);
    return objUrl;
  })().finally(() => {
    inFlightRequests.delete(src);
  });

  inFlightRequests.set(src, reqPromise);
  return reqPromise;
}

export default function KycImage({
  src,
  alt = 'Document photo',
  className = '',
  style,
  fallback = null,
  onClick,
}) {
  const needsAuthProxy = isPrivateBlobUrl(src);
  const cachedObjectUrl = needsAuthProxy && src ? privateBlobUrlCache.get(src) || '' : '';
  const [resolvedState, setResolvedState] = useState({ source: '', url: '', failed: false });

  useEffect(() => {
    if (!needsAuthProxy || !src || cachedObjectUrl) return undefined;

    let active = true;
    fetchPrivateBlobObjectUrl(src)
      .then((objUrl) => {
        if (active) {
          setResolvedState({ source: src, url: objUrl, failed: false });
        }
      })
      .catch(() => {
        if (active) {
          setResolvedState({ source: src, url: '', failed: true });
        }
      });

    return () => {
      active = false;
    };
  }, [src, needsAuthProxy, cachedObjectUrl]);

  if (!src) return fallback;

  if (!needsAuthProxy) {
    return (
      <img
        src={src}
        alt={alt}
        className={className}
        style={style}
        onClick={onClick}
      />
    );
  }

  const finalUrl =
    cachedObjectUrl || (resolvedState.source === src ? resolvedState.url : '');
  if (finalUrl) {
    return (
      <img
        src={finalUrl}
        alt={alt}
        className={className}
        style={style}
        onClick={onClick}
      />
    );
  }

  if (fallback) return fallback;

  const isFailed = resolvedState.source === src && resolvedState.failed;
  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 11,
        color: '#64748b',
        background: '#f1f5f9',
        borderRadius: 8,
        padding: '8px 10px',
        ...style,
      }}
    >
      {isFailed ? 'Unavailable' : 'Loading...'}
    </div>
  );
}
