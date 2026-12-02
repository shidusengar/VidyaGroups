export const KYC_PHOTO_SLOTS = [
  {
    field: 'studentPhoto',
    kind: 'student-photo',
    label: 'Student Photo (Passport / Selfie)',
    shortLabel: 'Student Photo',
    hint: 'Clear face photo for ID card & student identity',
    maxDim: 480,
    blobMaxChars: 140000,
    inlineMaxDim: 340,
    inlineMaxChars: 50000,
    aspect: 'portrait',
  },
  {
    field: 'aadhaarFrontPhoto',
    kind: 'aadhaar-front',
    label: 'Aadhaar Card — Front Side',
    shortLabel: 'Aadhaar Front',
    hint: 'Front side showing Photo, Name & Aadhaar No.',
    maxDim: 1100,
    blobMaxChars: 350000,
    inlineMaxDim: 680,
    inlineMaxChars: 110000,
    aspect: 'card',
  },
  {
    field: 'aadhaarBackPhoto',
    kind: 'aadhaar-back',
    label: 'Aadhaar Card — Back Side',
    shortLabel: 'Aadhaar Back',
    hint: 'Back side showing Address & QR code',
    maxDim: 1100,
    blobMaxChars: 350000,
    inlineMaxDim: 680,
    inlineMaxChars: 110000,
    aspect: 'card',
  },
];

export const HOSTEL_KYC_PHOTO_SLOTS = [
  {
    field: 'studentPhoto',
    kind: 'student-photo',
    scope: 'hostel',
    label: 'Student Photo (Passport / Selfie)',
    shortLabel: 'Student Photo',
    hint: 'Clear face photo for hostel ID & entry register',
    maxDim: 480,
    blobMaxChars: 140000,
    inlineMaxDim: 340,
    inlineMaxChars: 50000,
    aspect: 'portrait',
  },
  {
    field: 'aadhaarFrontPhoto',
    kind: 'aadhaar-front',
    scope: 'hostel',
    label: 'Aadhaar Card — Front Side',
    shortLabel: 'Aadhaar Front',
    hint: 'Front side showing Photo, Name & Aadhaar No.',
    maxDim: 1100,
    blobMaxChars: 350000,
    inlineMaxDim: 680,
    inlineMaxChars: 110000,
    aspect: 'card',
  },
  {
    field: 'aadhaarBackPhoto',
    kind: 'aadhaar-back',
    scope: 'hostel',
    label: 'Aadhaar Card — Back Side',
    shortLabel: 'Aadhaar Back',
    hint: 'Back side showing Permanent Address',
    maxDim: 1100,
    blobMaxChars: 350000,
    inlineMaxDim: 680,
    inlineMaxChars: 110000,
    aspect: 'card',
  },
  {
    field: 'guardianIdPhoto',
    kind: 'guardian-id',
    scope: 'hostel',
    label: "Parent / Guardian ID (or College ID)",
    shortLabel: 'Guardian / College ID',
    hint: 'Parent Aadhaar or College Admission Card',
    maxDim: 1100,
    blobMaxChars: 350000,
    inlineMaxDim: 680,
    inlineMaxChars: 110000,
    aspect: 'card',
  },
];

export const PAYMENT_PROOF_SLOT = {
  field: 'paymentScreenshot',
  kind: 'payment-proof',
  maxDim: 900,
  blobMaxChars: 280000,
  inlineMaxDim: 550,
  inlineMaxChars: 95000,
};

export function isRemoteBlobUrl(url) {
  return typeof url === 'string' && url.includes('.blob.vercel-storage.com');
}

export function isPrivateBlobUrl(url) {
  return typeof url === 'string' && url.includes('.private.blob.vercel-storage.com');
}

export function compressImageFile(
  file,
  { maxDim = 700, maxChars = 0, quality = 0.8, mimeType = 'image/jpeg' } = {}
) {
  return new Promise((resolve, reject) => {
    if (!file || (file.type && !file.type.startsWith('image/'))) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WEBP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error('Invalid image format. Please choose JPG, PNG, or WEBP.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        if (mimeType === 'image/png' || !maxChars) {
          resolve(canvas.toDataURL(mimeType, quality));
          return;
        }

        let currentQuality = quality;
        let output = canvas.toDataURL(mimeType, currentQuality);
        while (output.length > maxChars && currentQuality > 0.44) {
          currentQuality = Math.max(0.42, Number((currentQuality - 0.08).toFixed(2)));
          output = canvas.toDataURL(mimeType, currentQuality);
        }
        resolve(output);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses image on client canvas and uploads it to Vercel Blob via /api/upload-kyc.
 * Falls back transparently to tightly compressed inline data URL in local dev or
 * before Vercel Blob is linked on the Vercel Dashboard.
 */
export async function uploadKycOrProofImage(file, slotConfig = {}) {
  const {
    kind = 'kyc-doc',
    scope = 'library',
    maxDim = 900,
    blobMaxChars = 300000,
    inlineMaxDim = 600,
    inlineMaxChars = 100000,
  } = slotConfig;

  const blobDataUrl = await compressImageFile(file, {
    maxDim,
    maxChars: blobMaxChars,
    quality: 0.82,
    mimeType: 'image/jpeg',
  });

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/upload-kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: blobDataUrl, kind, scope }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data?.stored === 'vercel-blob' && data?.url) {
          return {
            storedUrl: data.url,
            previewUrl: blobDataUrl,
            storageType: 'vercel-blob',
          };
        }
      }
    } catch {
      // Fallback below when offline or serverless endpoint is unavailable locally
    }
  }

  const inlineUrl =
    blobDataUrl.length <= inlineMaxChars
      ? blobDataUrl
      : await compressImageFile(file, {
          maxDim: inlineMaxDim,
          maxChars: inlineMaxChars,
          quality: 0.74,
          mimeType: 'image/jpeg',
        });

  return {
    storedUrl: inlineUrl,
    previewUrl: inlineUrl,
    storageType: 'inline',
  };
}

export async function deleteRemoteBlobUrls(urls, authToken) {
  const valid = Array.isArray(urls) ? urls.filter(isRemoteBlobUrl) : [];
  if (!valid.length || !authToken || typeof window === 'undefined') return;
  try {
    await fetch('/api/delete-kyc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ urls: valid }),
    });
  } catch {
    // Best-effort cleanup; ignore background deletion failures
  }
}
