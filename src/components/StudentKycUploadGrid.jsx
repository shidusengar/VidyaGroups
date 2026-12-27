import { useRef, useState } from 'react';
import { Camera, CheckCircle2, CreditCard, Trash2, Upload, User } from 'lucide-react';
import CameraCaptureModal from './CameraCaptureModal';
import KycImage from './KycImage';
import { KYC_PHOTO_SLOTS, uploadKycOrProofImage } from '../utils/imageUpload';

const SLOT_ICONS = {
  studentPhoto: User,
  aadhaarFrontPhoto: CreditCard,
  aadhaarBackPhoto: CreditCard,
  guardianIdPhoto: CreditCard,
};

export default function StudentKycUploadGrid({
  values = {},
  previews = {},
  onChangeField,
  onError,
  onPreview,
  compact = false,
  slots = KYC_PHOTO_SLOTS,
  scope = 'library',
  idPrefix = 'lms-kyc-input',
  accentColor = 'var(--library-color)',
  title = 'Student Photo & Aadhaar Card (Both Sides)',
  subtitle = 'Capture directly with camera or upload saved photo & Aadhaar Front/Back.',
  requiredFields = [],
  highlightMissing = false,
}) {
  const [busyField, setBusyField] = useState('');
  const [cameraSlot, setCameraSlot] = useState(null);
  const nativeCameraRefs = useRef({});

  const processImageFile = async (slot, file) => {
    if (!file) return;
    if (onError) onError('');
    setBusyField(slot.field);
    try {
      const result = await uploadKycOrProofImage(file, { ...slot, scope: slot.scope || scope });
      onChangeField(slot.field, result.storedUrl, result.previewUrl);
    } catch (err) {
      if (onError) {
        onError(err?.message || `Unable to upload ${slot.shortLabel}.`);
      }
    } finally {
      setBusyField('');
    }
  };

  const handleFilePick = async (slot, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await processImageFile(slot, file);
  };

  const handleOpenCamera = (slot) => {
    if (onError) onError('');
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      setCameraSlot(slot);
      return;
    }
    nativeCameraRefs.current[slot.field]?.click();
  };

  return (
    <div className={`lms-kyc-section ${compact ? 'compact' : ''}`}>
      <div className="lms-kyc-header">
        <div>
          <div className="lms-kyc-title">
            <Camera size={15} color={accentColor} />
            <span>{title}</span>
          </div>
          {subtitle && <p className="lms-kyc-sub">{subtitle}</p>}
        </div>
        <span className="lms-kyc-counter">
          {slots.filter((s) => Boolean(values[s.field] || previews[s.field])).length}/{slots.length} Uploaded
        </span>
      </div>

      <div className="lms-kyc-grid">
        {slots.map((slot) => {
          const Icon = SLOT_ICONS[slot.field] || CreditCard;
          const storedVal = values[slot.field] || '';
          const displaySrc = previews[slot.field] || storedVal;
          const isBusy = busyField === slot.field;
          const inputId = `${idPrefix}-${slot.field}`;
          const camInputId = `${idPrefix}-cam-${slot.field}`;
          const isRequired = requiredFields.includes(slot.field);
          const isMissing = highlightMissing && isRequired && !displaySrc;

          return (
            <div
              key={slot.field}
              className={`lms-kyc-card ${displaySrc ? 'uploaded' : ''} ${isMissing ? 'missing' : ''}`}
            >
              <div className="lms-kyc-card-label">
                <span>
                  {slot.label}
                  {isRequired && (
                    <span className="lms-kyc-req-star" aria-label="required"> *</span>
                  )}
                </span>
                {displaySrc ? (
                  <CheckCircle2 size={14} color="#16a34a" />
                ) : isRequired ? (
                  <span className="lms-kyc-req-pill">Required</span>
                ) : null}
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
                <button
                  type="button"
                  className="lms-btn lms-btn-outline lms-btn-sm lms-kyc-cam-btn"
                  disabled={Boolean(busyField)}
                  onClick={() => handleOpenCamera(slot)}
                  title={`Capture ${slot.shortLabel} with camera`}
                >
                  <Camera size={13} />
                  {isBusy ? 'Saving...' : 'Camera'}
                </button>

                <input
                  id={camInputId}
                  name={`${scope}-cam-${slot.field}`}
                  ref={(el) => {
                    nativeCameraRefs.current[slot.field] = el;
                  }}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={Boolean(busyField)}
                  onChange={(e) => handleFilePick(slot, e)}
                  style={{ display: 'none' }}
                />

                <label
                  htmlFor={inputId}
                  className="lms-btn lms-btn-outline lms-btn-sm lms-kyc-upload-btn"
                  title={`Upload ${slot.shortLabel} from device`}
                >
                  <Upload size={13} />
                  {isBusy ? 'Uploading...' : displaySrc ? 'Change' : 'Upload'}
                  <input
                    id={inputId}
                    name={`${scope}-${slot.field}`}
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

      {cameraSlot && (
        <CameraCaptureModal
          slot={cameraSlot}
          onClose={() => setCameraSlot(null)}
          onFallbackNative={() => {
            const target = cameraSlot;
            setCameraSlot(null);
            nativeCameraRefs.current[target.field]?.click();
          }}
          onCaptured={async (file) => {
            const target = cameraSlot;
            setCameraSlot(null);
            await processImageFile(target, file);
          }}
        />
      )}
    </div>
  );
}
