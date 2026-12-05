import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw, SwitchCamera, X } from 'lucide-react';

export default function CameraCaptureModal({
  slot,
  onCaptured,
  onFallbackNative,
  onClose,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [capturedUrl, setCapturedUrl] = useState('');
  const [capturedFile, setCapturedFile] = useState(null);
  const [camError, setCamError] = useState('');
  const [starting, setStarting] = useState(true);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore track stop error
        }
      });
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (capturedUrl) return undefined;
    let active = true;

    async function startCamera() {
      stopStream();
      setStarting(true);
      setCamError('');

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCamError('Live browser camera is not supported here. Use Device Camera instead.');
        setStarting(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (!active) return;
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('permission') || msg.includes('denied') || err?.name === 'NotAllowedError') {
          setCamError('Camera permission denied. Allow camera access or use Device Camera.');
        } else {
          setCamError('Could not open live camera. Try switching camera or Device Camera.');
        }
      } finally {
        if (active) setStarting(false);
      }
    }

    startCamera();
    return () => {
      active = false;
      stopStream();
    };
  }, [facingMode, capturedUrl]);

  useEffect(() => {
    return () => {
      stopStream();
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    };
  }, [capturedUrl]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const fileName = `${slot?.field || 'photo'}-${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        const preview = URL.createObjectURL(blob);
        stopStream();
        setCapturedFile(file);
        setCapturedUrl(preview);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetake = () => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedUrl('');
    setCapturedFile(null);
  };

  const handleUsePhoto = () => {
    if (!capturedFile) return;
    stopStream();
    onCaptured(capturedFile);
  };

  return (
    <div
      className="lms-modal-backdrop"
      onClick={() => {
        stopStream();
        onClose();
      }}
    >
      <div className="lms-modal lms-cam-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lms-modal-head">
          <div>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18 }}>
              <Camera size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {slot?.label || 'Take Photo with Camera'}
            </h3>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {slot?.aspect === 'portrait'
                ? 'Align face clearly inside the frame.'
                : 'Hold Aadhaar / ID card flat inside the frame with good light.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close camera"
            onClick={() => {
              stopStream();
              onClose();
            }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-dark)' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="lms-cam-stage">
          {capturedUrl ? (
            <img src={capturedUrl} alt="Captured preview" className="lms-cam-video" />
          ) : camError ? (
            <div className="lms-cam-error-box">
              <p>{camError}</p>
              {onFallbackNative && (
                <button
                  type="button"
                  className="lms-btn lms-btn-primary lms-btn-sm"
                  onClick={() => {
                    stopStream();
                    onFallbackNative();
                  }}
                >
                  <Camera size={14} /> Use Device Camera
                </button>
              )}
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="lms-cam-video"
              />
              <div
                className={`lms-cam-guide ${slot?.aspect === 'portrait' ? 'portrait' : 'card'}`}
                aria-hidden="true"
              />
              {starting && (
                <div className="lms-cam-loading">Starting camera...</div>
              )}
            </>
          )}
        </div>

        <div className="lms-cam-controls">
          {capturedUrl ? (
            <>
              <button
                type="button"
                className="lms-btn lms-btn-outline"
                onClick={handleRetake}
              >
                <RefreshCw size={14} /> Retake
              </button>
              <button
                type="button"
                className="lms-btn lms-btn-green"
                onClick={handleUsePhoto}
              >
                <CheckCircle2 size={15} /> Use Photo
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="lms-btn lms-btn-outline lms-btn-sm"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                title="Switch between Front and Back camera"
              >
                <SwitchCamera size={14} />
                {facingMode === 'environment' ? 'Front Camera' : 'Back Camera'}
              </button>

              {!camError && (
                <button
                  type="button"
                  className="lms-btn lms-btn-primary"
                  disabled={starting}
                  onClick={handleCapture}
                >
                  <Camera size={15} /> Capture Photo
                </button>
              )}

              {onFallbackNative && (
                <button
                  type="button"
                  className="lms-btn lms-btn-outline lms-btn-sm"
                  onClick={() => {
                    stopStream();
                    onFallbackNative();
                  }}
                >
                  Phone Camera
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
