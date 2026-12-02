import { useEffect, useState } from 'react';
import { getLibraryAdminToken } from '../services/libraryStore';
import { isPrivateBlobUrl } from '../utils/imageUpload';

export default function KycImage({
  src,
  alt = 'Document photo',
  className = '',
  style,
  fallback = null,
  onClick,
}) {
  const needsAuthProxy = isPrivateBlobUrl(src);
  const [resolvedState, setResolvedState] = useState({ source: '', url: '', failed: false });

  useEffect(() => {
    if (!needsAuthProxy || !src) return undefined;

    let active = true;
    let createdObjectUrl = '';
    const controller = new AbortController();

    (async () => {
      try {
        const token = await getLibraryAdminToken();
        if (!token) {
          throw new Error('Admin login required');
        }
        const res = await fetch(`/api/kyc-file?url=${encodeURIComponent(src)}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        createdObjectUrl = URL.createObjectURL(blob);
        if (active) {
          setResolvedState({ source: src, url: createdObjectUrl, failed: false });
        } else {
          URL.revokeObjectURL(createdObjectUrl);
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setResolvedState({ source: src, url: '', failed: true });
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [src, needsAuthProxy]);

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

  const isCurrentSource = resolvedState.source === src;
  if (isCurrentSource && resolvedState.url) {
    return (
      <img
        src={resolvedState.url}
        alt={alt}
        className={className}
        style={style}
        onClick={onClick}
      />
    );
  }

  if (fallback) return fallback;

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
      {isCurrentSource && resolvedState.failed ? 'Unavailable' : 'Loading...'}
    </div>
  );
}
