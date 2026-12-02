import { useState } from 'react';
import { Camera, CheckCircle2, CreditCard, Trash2, Upload, User } from 'lucide-react';
import KycImage from './KycImage';
import { KYC_PHOTO_SLOTS, uploadKycOrProofImage } from '../utils/imageUpload';

const SLOT_ICONS = {
  studentPhoto: User,
  aadhaarFrontPhoto: CreditCard,
  aadhaarBackPhoto: CreditCard,
};

export default function StudentKycUploadGrid({
  values = {},
  previews = {},
  onChangeField,
  onError,
  onPreview,
  compact = false,
  title = 'Student Photo & Aadhaar Card (Both Sides)',
  subtitle = 'Upload student face photo + Aadhaar Front & Back for identity verification.',
}) {
  const [busyField, setBusyField] = useState('');

  const handleFilePick = async (slot, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (onError) onError('');
    setBusyField(slot.field);
    try {
      const result = await uploadKycOrProofImage(file, slot);
      onChangeField(slot.field, result.storedUrl, result.previewUrl);
    } catch (err) {
      if (onError) {
        onError(err?.message || `Unable to upload ${slot.shortLabel}.`);
      }
    } finally {
      setBusyField('');
    }
  };

  return (
    <div className={`lms-kyc-section ${compact ? 'compact' : ''}`}>
      <div className="lms-kyc-header">
        <div>
          <div className="lms-kyc-title">
            <Camera size={15} color="var(--library-color)" />
            <span>{title}</span>
          </div>
          {subtitle && <p className="lms-kyc-sub">{subtitle}</p>}
        </div>
        <span className="lms-kyc-counter">
          {KYC_PHOTO_SLOTS.filter((s) => Boolean(values[s.field] || previews[s.field])).length}/3 Uploaded
        </span>
      </div>

      <div className="lms-kyc-grid">
        {KYC_PHOTO_SLOTS.map((slot) => {
          const Icon = SLOT_ICONS[slot.field] || CreditCard;
          const storedVal = values[slot.field] || '';
          const displaySrc = previews[slot.field] || storedVal;
          const isBusy = busyField === slot.field;

          return (
            <div
              key={slot.field}
              className={`lms-kyc-card ${displaySrc ? 'uploaded' : ''}`}
            >
              <div className="lms-kyc-card-label">
                <span>{slot.label}</span>
                {displaySrc && <CheckCircle2 size={14} color="#16a34a" />}
              </div>

              <div
                className={`lms-kyc-preview-box ${slot.aspect === 'portrait' ? 'portrait' : 'card'}`}
                onClick={() => {
                  if (displaySrc && onPreview) onPreview(slot, displaySrc);
                }}
                style={{ cursor: displaySrc && onPreview ? 'zoom-in' : 'default' }}
                title={displaySrc && onPreview ? 'Click to view full size' : slot.hint}
              >
                {displaySrc ? (
                  <KycImage src={displaySrc} alt={slot.label} className="lms-kyc-thumb" />
                ) : (
                  <div className="lms-kyc-placeholder">
                    <Icon size={22} />
                    <span>{slot.hint}</span>
                  </div>
                )}
              </div>

              <div className="lms-kyc-actions">
                <label
                  htmlFor={`lms-kyc-input-${slot.field}`}
                  className="lms-btn lms-btn-outline lms-btn-sm lms-kyc-upload-btn"
                >
                  <Upload size={13} />
                  {isBusy ? 'Uploading...' : displaySrc ? 'Change' : 'Upload Photo'}
                  <input
                    id={`lms-kyc-input-${slot.field}`}
                    name={slot.field}
                    type="file"
                    accept="image/*"
                    disabled={Boolean(busyField)}
                    onChange={(e) => handleFilePick(slot, e)}
                    style={{ display: 'none' }}
                  />
                </label>

                {displaySrc && (
                  <button
                    type="button"
                    className="lms-btn lms-btn-outline lms-btn-sm"
                    style={{ color: '#b91c1c', padding: '5px 8px' }}
                    disabled={Boolean(busyField)}
                    onClick={() => onChangeField(slot.field, '', '')}
                    title={`Remove ${slot.shortLabel}`}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
