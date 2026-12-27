import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  Sparkles,
  Upload,
  UserPlus,
} from 'lucide-react';
import CameraCaptureModal from './CameraCaptureModal';
import VidyaLogo from './Logo';
import StudentKycUploadGrid from './StudentKycUploadGrid';
import {
  PAYMENT_PROOF_SLOT,
  compressImageFile,
  isPrivateBlobUrl,
  uploadKycOrProofImage,
} from '../utils/imageUpload';
import {
  DEFAULT_LIBRARY_SETTINGS,
  LIBRARY_SHIFT_OPTIONS,
  LOCKER_FEE,
  addDaysISO,
  findPlan,
  formatDateDisplay,
  getSeatLabels,
  getShiftPlanPrice,
  getTodayISO,
  resolveStudentQrImage,
  submitPublicLibraryRenewal,
  submitStudentRegistration,
  subscribePublicLibraryStore,
} from '../services/libraryStore';
import '../styles/library-lms.css';

const COUPON_STORAGE_KEY = 'vidya_online_coupon_v2';

function getStudentInitials(name) {
  const parts = String(name || 'VL')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildIdCardQrUrl(pass) {
  const data = [
    'VIDYA LIBRARY ID CARD',
    `ID: ${pass.regId}`,
    `Name: ${pass.name}`,
    `Phone: +91 ${pass.phone}`,
    `Seat: ${pass.seatNumber || 'Counter'}`,
    `Shift: ${pass.shift}`,
    `Valid Till: ${pass.formattedExpiryDate}`,
  ].join(' | ');
  return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(data)}`;
}

const COURSE_OPTIONS = [
  'UPSC Aspirant',
  'SSC / Banking',
  'College Student',
  'CA / Medical / Other',
  'Working Professional',
];

const SHIFT_OPTIONS = LIBRARY_SHIFT_OPTIONS;

export default function LibraryRegistrationForm({
  preselectedPlanId = 'quarterly',
  compact = false,
}) {
  const [storeState, setStoreState] = useState({
    settings: DEFAULT_LIBRARY_SETTINGS,
    metrics: { occupiedSeats: {}, availableSeatsCount: 50 },
    mode: 'local',
    loading: false,
  });

  const [renewInfo, setRenewInfo] = useState({
    regId: '',
    planId: '',
    amount: 0,
    seatNumber: '',
    name: '',
  });
  const [renewalPlanOverride, setRenewalPlanOverride] = useState('');
  const [renewalDismissed, setRenewalDismissed] = useState(false);
  const [renewalUtr, setRenewalUtr] = useState('');
  const [renewalScreenshot, setRenewalScreenshot] = useState('');
  const [renewalPreview, setRenewalPreview] = useState('');
  const [renewalBusy, setRenewalBusy] = useState(false);
  const [renewalSubmitted, setRenewalSubmitted] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribePublicLibraryStore((snap) => {
      setStoreState({
        settings: snap.settings,
        metrics: {
          occupiedSeats: snap.occupiedSeats || {},
          availableSeatsCount: snap.availableSeatsCount ?? snap.totalSeats ?? 85,
        },
        mode: snap.mode,
        loading: snap.loading,
      });
    });
    return unsubscribe;
  }, []);

  const { settings, metrics } = storeState;
  const matchedRenewStudent = renewInfo.regId
    ? {
        regId: renewInfo.regId,
        name: renewInfo.name || 'Student',
        seatNumber: renewInfo.seatNumber || '',
        planId: renewalPlanOverride || renewInfo.planId || preselectedPlanId,
        planPrice: renewInfo.amount || 0,
      }
    : null;
  const initialPlan = findPlan(settings, preselectedPlanId);

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [kycAttempted, setKycAttempted] = useState(false);
  const kycSectionRef = useRef(null);
  const [showSeatGrid, setShowSeatGrid] = useState(!compact);
  const [submittedPass, setSubmittedPass] = useState(null);
  const [idCardPhoto, setIdCardPhoto] = useState('');
  const [idCameraOpen, setIdCameraOpen] = useState(false);
  const idCamNativeRef = useRef(null);
  const [kycPreviews, setKycPreviews] = useState({
    studentPhoto: '',
    aadhaarFrontPhoto: '',
    aadhaarBackPhoto: '',
  });
  const [paymentPreview, setPaymentPreview] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    queueMicrotask(() => {
      const qs = new URLSearchParams(window.location.search);
      const nextRenew = qs.get('renew') || '';
      if (nextRenew) {
        setRenewInfo({
          regId: nextRenew,
          planId: qs.get('plan') || '',
          amount: Number(qs.get('amt')) || 0,
          seatNumber: qs.get('seat') || '',
          name: qs.get('name') || '',
        });
      }
      try {
        const saved = window.sessionStorage.getItem(COUPON_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            parsed?.discount >= 100 &&
            parsed?.discount <= 200 &&
            parsed?.code === `VIDYA${parsed.discount}`
          ) {
            setAppliedCoupon(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }
    });
  }, []);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    course: COURSE_OPTIONS[0],
    shift: SHIFT_OPTIONS[0],
    planId: initialPlan.id,
    startDate: getTodayISO(),
    seatNumber: '',
    lockerRequired: false,
    studentPhoto: '',
    aadhaarFrontPhoto: '',
    aadhaarBackPhoto: '',
    notes: '',
    paymentMode: 'Will Pay at Library Desk / Counter',
    utr: '',
    paymentScreenshot: '',
  });

  const activePlan = findPlan(settings, form.planId);
  const activePlanBasePrice = getShiftPlanPrice(activePlan, form.shift, { isOnlineForm: true });
  const lockerFee = form.lockerRequired ? LOCKER_FEE : 0;
  const totalBeforeCoupon = activePlanBasePrice + lockerFee;
  const couponDiscount = appliedCoupon?.discount || 0;
  const finalPayable = Math.max(1, totalBeforeCoupon - couponDiscount);
  const validTillISO = addDaysISO(form.startDate || getTodayISO(), activePlan.durationDays);
  const seatLabels = getSeatLabels(settings.totalSeats);
  const occupiedSeats = metrics?.occupiedSeats || {};

  const updateField = (field, value) => {
    setError('');
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handlePlanChange = (nextPlanId) => {
    const nextPlan = findPlan(settings, nextPlanId);
    setError('');
    setForm((prev) => ({
      ...prev,
      planId: nextPlan.id,
    }));
  };

  const handleApplyOnlineCoupon = () => {
    if (appliedCoupon) return;
    const discount = Math.floor(100 + Math.random() * 101);
    const coupon = { code: `VIDYA${discount}`, discount };
    setAppliedCoupon(coupon);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(coupon));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const validateStep1 = () => {
    if (!form.name.trim()) {
      setError('Please enter your full name.');
      return false;
    }
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return false;
    }
    if (form.seatNumber && occupiedSeats[form.seatNumber]) {
      setError(`Seat ${form.seatNumber} is already reserved. Please pick another seat or Auto-Assign.`);
      return false;
    }
    const missingDocs = [];
    if (!form.studentPhoto) missingDocs.push('Student Photo');
    if (!form.aadhaarFrontPhoto) missingDocs.push('Aadhaar Front');
    if (!form.aadhaarBackPhoto) missingDocs.push('Aadhaar Back');
    if (missingDocs.length > 0) {
      setKycAttempted(true);
      setError(
        `Mandatory documents required: Please capture or upload ${missingDocs.join(', ')} before continuing.`
      );
      kycSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    setKycAttempted(false);
    return true;
  };

  const completeRegistration = async (overridePaymentMode) => {
    setSubmitting(true);
    setError('');
    try {
      const effectiveMode =
        overridePaymentMode ||
        (settings.enableQrPaymentStep ? form.paymentMode : 'Will Pay at Library Desk / Counter');
      const created = await submitStudentRegistration({
        ...form,
        paymentMode: effectiveMode,
        paymentScreenshot: effectiveMode === 'Paid via QR / UPI' ? form.paymentScreenshot : '',
        couponCode: appliedCoupon?.code || '',
        couponDiscount: appliedCoupon?.discount || 0,
      });
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(COUPON_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      }
      setAppliedCoupon(null);
      setSubmittedPass(created);
      setStep(3);
    } catch (err) {
      setError(err?.message || 'Unable to save registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep1Submit = async (e) => {
    e.preventDefault();
    if (!validateStep1()) return;

    if (settings.enableQrPaymentStep) {
      setStep(2);
    } else {
      await completeRegistration('Will Pay at Library Desk / Counter');
    }
  };

  const handleStep2Submit = async (e) => {
    e.preventDefault();
    if (form.paymentMode === 'Paid via QR / UPI') {
      const rawUtr = form.utr.trim();
      const cleanUtr = form.utr.replace(/\D/g, '');
      if (rawUtr && cleanUtr.length !== 12) {
        setError('UTR / UPI Reference number must be exactly 12 digits.');
        return;
      }
      if (cleanUtr.length !== 12 && !form.paymentScreenshot) {
        setError(
          "Payment proof required: Enter a valid 12-digit UTR number OR upload your payment screenshot. If paying later at the desk, choose 'Will Pay at Library Desk / Counter'."
        );
        return;
      }
    }
    await completeRegistration();
  };

  const handleKycFieldChange = (field, storedUrl, previewUrl) => {
    setError('');
    setForm((prev) => ({ ...prev, [field]: storedUrl }));
    setKycPreviews((prev) => ({ ...prev, [field]: previewUrl || '' }));
  };

  const handleScreenshotUpload = async (e, isRenewal = false) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const { storedUrl, previewUrl } = await uploadKycOrProofImage(file, PAYMENT_PROOF_SLOT);
      if (isRenewal) {
        setRenewalScreenshot(storedUrl);
        setRenewalPreview(previewUrl);
      } else {
        updateField('paymentScreenshot', storedUrl);
        setPaymentPreview(previewUrl);
      }
    } catch (err) {
      setError(err?.message || 'Could not process screenshot image.');
    }
  };

  const applyIdCardPhotoFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, {
        maxDim: 340,
        maxChars: 55000,
        quality: 0.78,
      });
      setIdCardPhoto(compressed);
    } catch (err) {
      setError(err?.message || 'Could not load photo for ID card.');
    }
  };

  const handleIdPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await applyIdCardPhotoFile(file);
  };

  const resetForm = () => {
    const defaultPlan = findPlan(settings, preselectedPlanId);
    setSubmittedPass(null);
    setIdCardPhoto('');
    setKycPreviews({ studentPhoto: '', aadhaarFrontPhoto: '', aadhaarBackPhoto: '' });
    setPaymentPreview('');
    setStep(1);
    setError('');
    setKycAttempted(false);
    setForm({
      name: '',
      phone: '',
      email: '',
      course: COURSE_OPTIONS[0],
      shift: SHIFT_OPTIONS[0],
      planId: defaultPlan.id,
      startDate: getTodayISO(),
      seatNumber: '',
      lockerRequired: false,
      studentPhoto: '',
      aadhaarFrontPhoto: '',
      aadhaarBackPhoto: '',
      notes: '',
      paymentMode: 'Will Pay at Library Desk / Counter',
      utr: '',
      paymentScreenshot: '',
    });
  };

  const buildOwnerWhatsAppLink = (pass) => {
    const ownerPhone = String(settings.whatsappNumber || '919999893075').replace(/\D/g, '');
    const kycFlags = [
      pass.studentPhoto ? 'Photo ✓' : null,
      pass.aadhaarFrontPhoto ? 'Aadhaar Front ✓' : null,
      pass.aadhaarBackPhoto ? 'Aadhaar Back ✓' : null,
    ].filter(Boolean);
    const msg = [
      `Hello Vidya Library, I just submitted my online registration:`,
      `Reg ID: ${pass.regId}`,
      `Name: ${pass.name}`,
      `Phone: ${pass.phone}`,
      `Plan: ${pass.planName} (₹${pass.planPrice})${pass.couponDiscount ? ` [Coupon ${pass.couponCode}: -₹${pass.couponDiscount}]` : ''}`,
      `Seat: ${pass.seatNumber || 'Auto-Assign at Counter'}`,
      `Shift: ${pass.shift || SHIFT_OPTIONS[0]}`,
      `Locker: ${pass.lockerRequired ? 'Locker ✓ (+₹100)' : 'Not Taken'}`,
      `Valid: ${pass.formattedStartDate} to ${pass.formattedExpiryDate}`,
      `Payment: ${pass.paymentMode}${pass.amountPaid ? ` (₹${pass.amountPaid})` : ''}${pass.utr ? ` | UTR: ${pass.utr}` : ''}`,
      ...(kycFlags.length ? [`KYC Uploaded: ${kycFlags.join(', ')}`] : []),
    ].join('\n');
    return `https://wa.me/${ownerPhone}?text=${encodeURIComponent(msg)}`;
  };

  const renewalSelectedPlan = findPlan(
    settings,
    renewalPlanOverride || matchedRenewStudent?.planId || activePlan.id
  );
  const renewalPlanName = renewalSelectedPlan.name;
  const renewalPayable =
    !renewalPlanOverride && matchedRenewStudent && Number(matchedRenewStudent.planPrice) > 0
      ? Number(matchedRenewStudent.planPrice)
      : renewalSelectedPlan.price;
  const renewalQrInfo = matchedRenewStudent
    ? resolveStudentQrImage(matchedRenewStudent, settings, renewalPayable)
    : { type: 'none', qrUrl: '', upiUri: '', amount: 0 };
  const registrationQrInfo = resolveStudentQrImage(
    { name: form.name || 'Student', regId: 'NEW-REG' },
    settings,
    finalPayable
  );

  const handleRenewalSubmit = async (e) => {
    e.preventDefault();
    if (!matchedRenewStudent) return;
    const rawUtr = renewalUtr.trim();
    const cleanUtr = renewalUtr.replace(/\D/g, '');
    if (rawUtr && cleanUtr.length !== 12) {
      setError('UTR / UPI Reference number must be exactly 12 digits.');
      return;
    }
    if (cleanUtr.length !== 12 && !renewalScreenshot) {
      setError('Payment proof required: Please enter a valid 12-digit UTR OR upload your payment screenshot.');
      return;
    }
    setRenewalBusy(true);
    setError('');
    try {
      const utrText = cleanUtr.length === 12 ? cleanUtr : 'Screenshot Uploaded';
      await submitPublicLibraryRenewal({
        regId: matchedRenewStudent.regId,
        planId: renewalSelectedPlan.id,
        utr: utrText,
        screenshot: renewalScreenshot,
        notes: `Renewal UTR: ${utrText} (${renewalPlanName} ₹${renewalPayable})`,
      });
      setRenewalSubmitted(true);
      const ownerPhone = String(settings.whatsappNumber || '919999893075').replace(/\D/g, '');
      const waMsg = [
        `Hello Vidya Library, I have paid my membership renewal fee:`,
        `Reg ID: ${matchedRenewStudent.regId}`,
        `Name: ${matchedRenewStudent.name}`,
        `Seat: ${matchedRenewStudent.seatNumber || 'Counter'}`,
        `Plan: ${renewalPlanName} (₹${renewalPayable})`,
        `UTR / Ref: ${utrText}`,
      ].join('\n');
      if (typeof window !== 'undefined') {
        window.open(`https://wa.me/${ownerPhone}?text=${encodeURIComponent(waMsg)}`, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err?.message || 'Unable to submit renewal proof.');
    } finally {
      setRenewalBusy(false);
    }
  };

  if (matchedRenewStudent && !renewalDismissed) {
    return (
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--library-color)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              <RefreshCw size={14} /> Quick Membership Renewal
            </span>
            <h3
              style={{
                fontFamily: "'Playfair Display', serif",
                fontSize: compact ? 20 : 24,
                color: 'var(--text-dark)',
                marginTop: 4,
              }}
            >
              Renewing Seat for {matchedRenewStudent.name}
            </h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {matchedRenewStudent.regId} · Seat {matchedRenewStudent.seatNumber || 'Counter'} · Secure Online Fee Renewal
            </p>
          </div>
          <button
            type="button"
            className="lms-btn lms-btn-outline lms-btn-sm"
            onClick={() => setRenewalDismissed(true)}
          >
            New Registration Instead
          </button>
        </div>

        {error && <div className="lms-error">{error}</div>}

        {renewalSubmitted ? (
          <div className="lms-pass-card">
            <h4 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, marginBottom: 6 }}>
              Renewal Proof Submitted!
            </h4>
            <p style={{ fontSize: 13, color: 'var(--text-mid)', marginBottom: 14 }}>
              Your UTR reference has been attached to <strong>{matchedRenewStudent.regId}</strong>. Vidya Library admin will verify and extend your seat validity shortly.
            </p>
            <button
              type="button"
              className="lms-btn lms-btn-outline"
              onClick={() => setRenewalDismissed(true)}
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleRenewalSubmit}>
            <div
              style={{
                background: 'var(--off-white)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '10px 14px',
                marginBottom: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
                fontSize: 13,
              }}
            >
              <span>
                <strong>Plan:</strong> {renewalPlanName}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <label htmlFor="renew-plan-select" style={{ fontSize: 12, fontWeight: 600 }}>
                  Switch Plan:
                </label>
                <select
                  id="renew-plan-select"
                  name="renewalPlanId"
                  value={renewalSelectedPlan.id}
                  onChange={(e) => setRenewalPlanOverride(e.target.value)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 6,
                    border: '1px solid var(--border)',
                    fontSize: 12,
                  }}
                >
                  {settings.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (₹{p.price})
                    </option>
                  ))}
                </select>
                <span>
                  <strong>Payable:</strong> ₹{renewalPayable}
                </span>
              </div>
            </div>

            <div className="lms-qr-box">
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--white)',
                  border: '1px solid var(--border)',
                  padding: '5px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 12,
                }}
              >
                <QrCode size={15} color="var(--library-color)" /> Payable Renewal Fee: ₹{renewalPayable}
              </div>

              {renewalQrInfo.qrUrl ? (
                <>
                  <img
                    src={renewalQrInfo.qrUrl}
                    alt="Vidya Library Payment QR Code"
                    className="lms-qr-img"
                  />
                  <p style={{ fontSize: 13, fontWeight: 600 }}>
                    Scan &amp; pay exact amount <strong>₹{renewalPayable}</strong> via GPay / PhonePe / Paytm
                  </p>
                  {renewalQrInfo.upiId && (
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      UPI ID: <strong>{renewalQrInfo.upiId}</strong> ({renewalQrInfo.payeeName})
                    </p>
                  )}
                  {renewalQrInfo.upiUri && (
                    <div style={{ marginTop: 10 }}>
                      <a href={renewalQrInfo.upiUri} className="lms-btn lms-btn-primary lms-btn-sm">
                        Pay ₹{renewalPayable} in UPI App ↗
                      </a>
                    </div>
                  )}
                </>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Pay ₹{renewalPayable} via QR / Cash at Vidya Library Reception Desk.
                </p>
              )}
            </div>

            <div className="lms-field" style={{ marginBottom: 14 }}>
              <label htmlFor="renew-utr">12-Digit UTR / Transaction Ref No. * (or upload screenshot below)</label>
              <input
                id="renew-utr"
                name="renewalUtr"
                type="text"
                placeholder="Enter 12-digit UTR number after UPI payment"
                value={renewalUtr}
                onChange={(e) => {
                  setError('');
                  setRenewalUtr(e.target.value);
                }}
              />
            </div>

            <div className="lms-field" style={{ marginBottom: 16 }}>
              <label htmlFor="renew-screenshot">Or Upload Payment Screenshot (PNG / JPG)</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <label htmlFor="renew-screenshot" className="lms-btn lms-btn-outline lms-btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> {renewalScreenshot ? 'Change Screenshot' : 'Upload Screenshot'}
                  <input
                    id="renew-screenshot"
                    name="renewalScreenshot"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleScreenshotUpload(e, true)}
                    style={{ display: 'none' }}
                  />
                </label>
                {renewalScreenshot && (
                  <>
                    <img
                      src={renewalPreview || renewalScreenshot}
                      alt="Renewal proof"
                      style={{ height: 48, borderRadius: 6, border: '1px solid var(--border)' }}
                    />
                    <button
                      type="button"
                      className="lms-btn lms-btn-outline lms-btn-sm"
                      onClick={() => {
                        setRenewalScreenshot('');
                        setRenewalPreview('');
                      }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="lms-btn lms-btn-green"
              style={{ width: '100%' }}
              disabled={renewalBusy}
            >
              <MessageCircle size={16} />
              {renewalBusy ? 'Submitting...' : 'Submit Renewal Proof & Notify on WhatsApp'}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="lms-card">
      <div className="lms-card-header">
        <div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--library-color)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            <UserPlus size={14} /> Online Seat Registration
          </span>
          <h3
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: compact ? 20 : 24,
              color: 'var(--text-dark)',
              marginTop: 4,
            }}
          >
            Register &amp; Reserve Your Study Seat
          </h3>
        </div>
        <span className="lms-badge lms-badge-active">
          <Armchair size={13} /> {metrics?.availableSeatsCount ?? settings.totalSeats} Seats Available
        </span>
      </div>

      {/* Step Indicator */}
      <div className="lms-step-pills lms-no-print">
        <span className={`lms-step-pill ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}>
          1. Student &amp; Seat
        </span>
        {settings.enableQrPaymentStep && (
          <span className={`lms-step-pill ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}>
            2. QR / Fee Payment
          </span>
        )}
        <span className={`lms-step-pill ${step === 3 ? 'active' : ''}`}>
          {settings.enableQrPaymentStep ? '3. Student ID Card' : '2. Student ID Card'}
        </span>
      </div>

      {error && <div className="lms-error">{error}</div>}

      {/* ── Step 1: Student & Seat Details ── */}
      {step === 1 && (
        <form onSubmit={handleStep1Submit}>
          <div className="lms-form-grid">
            <div className="lms-field">
              <label htmlFor="reg-name">Full Name *</label>
              <input
                id="reg-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Enter student full name"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                required
              />
            </div>

            <div className="lms-field">
              <label htmlFor="reg-phone">Mobile / WhatsApp Number *</label>
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                required
              />
            </div>

            <div className="lms-field">
              <label htmlFor="reg-email">Email Address (for Auto Expiry Reminders)</label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="student@example.com"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
              />
            </div>

            <div className="lms-field">
              <label htmlFor="reg-course">Exam / Course</label>
              <select
                id="reg-course"
                name="course"
                value={form.course}
                onChange={(e) => updateField('course', e.target.value)}
              >
                {COURSE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="lms-field">
              <label htmlFor="reg-shift">Preferred Shift</label>
              <select
                id="reg-shift"
                name="shift"
                value={form.shift}
                onChange={(e) => updateField('shift', e.target.value)}
              >
                {SHIFT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="lms-field">
              <label htmlFor="reg-plan">Membership Plan</label>
              <select
                id="reg-plan"
                name="planId"
                value={form.planId}
                onChange={(e) => handlePlanChange(e.target.value)}
              >
                {settings.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{getShiftPlanPrice(p, form.shift, { isOnlineForm: true })} ({p.durationDays} days)
                  </option>
                ))}
              </select>
            </div>

            <div className="lms-field">
              <label htmlFor="reg-start-date">Joining Date</label>
              <input
                id="reg-start-date"
                name="startDate"
                type="date"
                value={form.startDate}
                onChange={(e) => updateField('startDate', e.target.value)}
              />
            </div>

            <div className="lms-field">
              <label htmlFor="reg-seat-pref">Seat Preference</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="reg-seat-pref"
                  name="seatNumber"
                  type="text"
                  readOnly
                  value={form.seatNumber || 'Auto-Assign at Counter'}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setShowSeatGrid((s) => !s)}
                />
                <button
                  type="button"
                  className="lms-btn lms-btn-outline lms-btn-sm"
                  onClick={() => setShowSeatGrid((s) => !s)}
                >
                  {showSeatGrid ? 'Hide Seats' : 'Pick Seat'}
                </button>
              </div>
            </div>

            {showSeatGrid && (
              <div className="lms-form-full lms-seat-picker-wrap">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-mid)' }}>
                    Select an available seat (crossed seats are already occupied):
                  </span>
                  <button
                    type="button"
                    className={`lms-seat-chip ${form.seatNumber === '' ? 'selected' : ''}`}
                    style={{ padding: '4px 10px' }}
                    onClick={() => updateField('seatNumber', '')}
                  >
                    Auto-Assign at Counter
                  </button>
                </div>
                <div className="lms-seat-picker-grid">
                  {seatLabels.map((seat) => {
                    const taken = Boolean(occupiedSeats[seat]);
                    const selected = form.seatNumber === seat;
                    return (
                      <button
                        key={seat}
                        type="button"
                        disabled={taken}
                        className={`lms-seat-chip ${taken ? 'taken' : ''} ${selected ? 'selected' : ''}`}
                        onClick={() => updateField('seatNumber', seat)}
                        title={taken ? `Occupied (${occupiedSeats[seat].computedStatus})` : `Select ${seat}`}
                      >
                        {seat}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="lms-form-full" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                id="lms-locker-check"
                type="checkbox"
                checked={form.lockerRequired}
                onChange={(e) => updateField('lockerRequired', e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--library-color)' }}
              />
              <label htmlFor="lms-locker-check" style={{ fontSize: 13, color: 'var(--text-dark)', cursor: 'pointer', fontWeight: 600 }}>
                Need dedicated book locker facility (+ ₹{LOCKER_FEE} added to fee)
              </label>
            </div>

            <div className="lms-form-full" ref={kycSectionRef}>
              <StudentKycUploadGrid
                values={{
                  studentPhoto: form.studentPhoto,
                  aadhaarFrontPhoto: form.aadhaarFrontPhoto,
                  aadhaarBackPhoto: form.aadhaarBackPhoto,
                }}
                previews={kycPreviews}
                onChangeField={handleKycFieldChange}
                onError={setError}
                compact={compact}
                requiredFields={['studentPhoto', 'aadhaarFrontPhoto', 'aadhaarBackPhoto']}
                highlightMissing={kycAttempted}
                title="Student Photo & Aadhaar Card Upload (Mandatory *)"
                subtitle="Mandatory: Capture with camera or upload your passport/selfie photo + Aadhaar Card Front & Back to complete registration."
              />
            </div>
          </div>

          {/* Online Registration Instant Coupon (₹100–₹200) */}
          <div
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 10,
              border: appliedCoupon ? '1.5px solid #4ade80' : '1.5px dashed #dc2626',
              background: appliedCoupon ? '#f0fdf4' : '#fff5f5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              {appliedCoupon ? (
                <>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#166534', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={15} /> Coupon {appliedCoupon.code} Applied — You saved ₹{appliedCoupon.discount}!
                  </div>
                  <div style={{ fontSize: 12, color: '#15803d', marginTop: 2 }}>
                    Plan ₹{activePlanBasePrice}
                    {lockerFee > 0 ? ` + Locker ₹${lockerFee}` : ''} − Coupon ₹{appliedCoupon.discount} ={' '}
                    <strong>Final Payable ₹{finalPayable}</strong>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={15} /> Online Registration Offer: Instant ₹100–₹200 Off!
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Tap to unlock your random online registration coupon code right now.
                  </div>
                </>
              )}
            </div>
            {!appliedCoupon && (
              <button
                type="button"
                className="lms-btn lms-btn-green lms-btn-sm"
                onClick={handleApplyOnlineCoupon}
              >
                <Sparkles size={14} /> Apply Instant Coupon
              </button>
            )}
          </div>

          <div className="lms-validity-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={18} color="var(--library-color)" />
              <span style={{ fontSize: 13, color: 'var(--text-dark)' }}>
                <strong>Final Payable:</strong> ₹{finalPayable}
                {form.lockerRequired && (
                  <span style={{ color: '#166534', fontWeight: 700, marginLeft: 6, fontSize: 12 }}>
                    (Locker ✓ +₹{LOCKER_FEE} incl.)
                  </span>
                )}
                {couponDiscount > 0 && (
                  <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)', marginLeft: 6, fontSize: 12 }}>
                    ₹{totalBeforeCoupon}
                  </span>
                )}{' '}
                &nbsp;·&nbsp; <strong>Valid Till:</strong> {formatDateDisplay(validTillISO)}
              </span>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Auto reminder {settings.reminderDaysBefore} days before expiry
            </span>
          </div>

          <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {compact && (
                <Link to="/library-register" style={{ color: 'var(--library-color)', fontWeight: 600 }}>
                  Open full-page registration ↗
                </Link>
              )}
            </span>
            <button
              type="submit"
              className="lms-btn lms-btn-primary"
              disabled={submitting}
            >
              {settings.enableQrPaymentStep ? (
                <>
                  Continue to Payment / QR <ArrowRight size={16} />
                </>
              ) : (
                <>
                  {submitting ? 'Submitting...' : 'Complete Registration'} <CheckCircle2 size={16} />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* ── Step 2: QR Code & Payment Verification ── */}
      {step === 2 && (
        <form onSubmit={handleStep2Submit}>
          <div className="lms-qr-box">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--white)',
                border: '1px solid var(--border)',
                padding: '5px 12px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--text-dark)',
                marginBottom: 12,
              }}
            >
              <QrCode size={15} color="var(--library-color)" /> Final Payable: ₹{finalPayable} ({activePlan.name}
              {form.lockerRequired ? ` + Locker ₹${LOCKER_FEE}` : ''}
              {couponDiscount > 0 ? ` · Coupon -₹${couponDiscount}` : ''})
            </div>

            {registrationQrInfo.qrUrl ? (
              <>
                <img
                  src={registrationQrInfo.qrUrl}
                  alt="Vidya Library Payment QR Code"
                  className="lms-qr-img"
                />
                <p style={{ fontSize: 13, color: 'var(--text-dark)', fontWeight: 600 }}>
                  Scan this QR using GPay / PhonePe / Paytm — exact amount <strong>₹{finalPayable}</strong> is auto-filled
                </p>
                {registrationQrInfo.upiId && (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    UPI ID: <strong>{registrationQrInfo.upiId}</strong> ({registrationQrInfo.payeeName})
                  </p>
                )}
                {registrationQrInfo.upiUri && (
                  <div style={{ marginTop: 10 }}>
                    <a href={registrationQrInfo.upiUri} className="lms-btn lms-btn-primary lms-btn-sm">
                      Pay ₹{finalPayable} via UPI App ↗
                    </a>
                  </div>
                )}
              </>
            ) : (
              <div style={{ padding: '12px 6px' }}>
                <QrCode size={42} color="var(--library-color)" style={{ marginBottom: 8 }} />
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-dark)' }}>
                  Pay ₹{finalPayable} via QR / Cash at Library Reception Desk
                </p>
              </div>
            )}
          </div>

          <div className="lms-form-grid">
            <div className="lms-form-full" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {['Paid via QR / UPI', 'Will Pay at Library Desk / Counter'].map((mode) => (
                <label
                  key={mode}
                  style={{
                    flex: '1 1 200px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 14px',
                    borderRadius: 10,
                    border:
                      form.paymentMode === mode
                        ? '2px solid var(--library-color)'
                        : '1px solid var(--border)',
                    background: form.paymentMode === mode ? 'var(--library-bg)' : 'var(--white)',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={form.paymentMode === mode}
                    onChange={() => updateField('paymentMode', mode)}
                    style={{ accentColor: 'var(--library-color)' }}
                  />
                  {mode}
                </label>
              ))}
            </div>

            {form.paymentMode === 'Paid via QR / UPI' && (
              <>
                <div className="lms-field">
                  <label htmlFor="reg-locked-payable">Locked Payable Amount (₹)</label>
                  <input
                    id="reg-locked-payable"
                    name="lockedPayable"
                    type="text"
                    readOnly
                    value={`₹${finalPayable}${form.lockerRequired ? ` (incl. ₹${LOCKER_FEE} Locker)` : ''}${couponDiscount > 0 ? ` (after ₹${couponDiscount} coupon)` : ''}`}
                    style={{ background: '#f1f5f9', fontWeight: 700 }}
                  />
                </div>
                <div className="lms-field">
                  <label htmlFor="reg-utr">12-Digit UTR / Ref No. * (or Screenshot below)</label>
                  <input
                    id="reg-utr"
                    name="utr"
                    type="text"
                    placeholder="e.g. 432819044112"
                    value={form.utr}
                    onChange={(e) => updateField('utr', e.target.value)}
                  />
                </div>
                <div className="lms-field lms-form-full">
                  <label htmlFor="reg-payment-screenshot">Payment Screenshot (Mandatory if UTR is blank)</label>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label
                      htmlFor="reg-payment-screenshot"
                      className="lms-btn lms-btn-outline lms-btn-sm"
                      style={{ cursor: 'pointer' }}
                    >
                      <Upload size={14} /> {form.paymentScreenshot ? 'Change Screenshot' : 'Upload Payment Screenshot'}
                      <input
                        id="reg-payment-screenshot"
                        name="paymentScreenshot"
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleScreenshotUpload(e, false)}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {form.paymentScreenshot && (
                      <>
                        <img
                          src={paymentPreview || form.paymentScreenshot}
                          alt="Payment proof"
                          style={{ height: 54, borderRadius: 6, border: '1px solid var(--border)' }}
                        />
                        <button
                          type="button"
                          className="lms-btn lms-btn-outline lms-btn-sm"
                          onClick={() => {
                            updateField('paymentScreenshot', '');
                            setPaymentPreview('');
                          }}
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="lms-btn lms-btn-outline"
              onClick={() => setStep(1)}
            >
              <ArrowLeft size={16} /> Back
            </button>
            <button
              type="submit"
              className="lms-btn lms-btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit Registration'} <CheckCircle2 size={16} />
            </button>
          </div>
        </form>
      )}

      {/* ── Step 3: Student ID Card ── */}
      {step === 3 && submittedPass && (
        <div className="lms-id-stage">
          <div className="lms-id-success-banner lms-no-print">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={22} color="#16a34a" />
              <div>
                <h4 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: '#14532d' }}>
                  Registration Submitted! Your ID Card is Ready
                </h4>
                <p style={{ fontSize: 12, color: '#15803d' }}>
                  Save, screenshot, or print this Vidya Library ID card to show at entry &amp; reception desk.
                </p>
              </div>
            </div>
            <span className="lms-badge lms-badge-pending">
              <ClipboardCheck size={13} /> Pending Desk Activation
            </span>
          </div>

          <div className="lms-id-card-print-area">
            <div className="lms-id-card">
              {/* ID Card Header */}
              <div className="lms-id-card-header">
                <div className="lms-id-brand">
                  <VidyaLogo size={46} variant="hero" />
                  <div>
                    <div
                      style={{
                        fontFamily: "'Playfair Display', serif",
                        fontSize: 19,
                        fontWeight: 900,
                        letterSpacing: '0.03em',
                        lineHeight: 1.1,
                      }}
                    >
                      VIDYA LIBRARY
                    </div>
                    <div style={{ fontSize: 11, color: '#fee2e2', marginTop: 2 }}>
                      24×7 AC Study Hall · Near ABES, Ghaziabad
                    </div>
                  </div>
                </div>
                <div className="lms-id-header-meta">
                  <span className="lms-id-tag">Student ID Card</span>
                  <span className="lms-id-reg-pill">{submittedPass.regId}</span>
                </div>
              </div>

              {/* ID Card Body */}
              <div className="lms-id-card-body">
                <div className="lms-id-photo-col">
                  <div className="lms-id-photo-box">
                    {idCardPhoto ||
                    kycPreviews.studentPhoto ||
                    (!isPrivateBlobUrl(submittedPass.studentPhoto) && submittedPass.studentPhoto) ? (
                      <img
                        src={idCardPhoto || kycPreviews.studentPhoto || submittedPass.studentPhoto}
                        alt={submittedPass.name}
                      />
                    ) : (
                      <>
                        <span className="lms-id-initials">
                          {getStudentInitials(submittedPass.name)}
                        </span>
                        <span className="lms-id-photo-sub">Member</span>
                      </>
                    )}
                  </div>
                  <div className="lms-id-photo-actions lms-no-print">
                    <button
                      type="button"
                      className="lms-id-photo-btn"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
                          setIdCameraOpen(true);
                        } else {
                          idCamNativeRef.current?.click();
                        }
                      }}
                    >
                      <Camera size={12} /> Camera
                    </button>
                    <input
                      id="reg-idcard-cam"
                      name="idCardCamPhoto"
                      ref={idCamNativeRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handleIdPhotoUpload}
                      style={{ display: 'none' }}
                    />
                    <label htmlFor="reg-idcard-photo" className="lms-id-photo-btn">
                      <Upload size={12} /> Upload
                      <input
                        id="reg-idcard-photo"
                        name="idCardPhoto"
                        type="file"
                        accept="image/*"
                        onChange={handleIdPhotoUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                  {idCameraOpen && (
                    <CameraCaptureModal
                      slot={{ field: 'idCardPhoto', label: 'ID Card Photo', aspect: 'portrait' }}
                      onClose={() => setIdCameraOpen(false)}
                      onFallbackNative={() => {
                        setIdCameraOpen(false);
                        idCamNativeRef.current?.click();
                      }}
                      onCaptured={async (file) => {
                        setIdCameraOpen(false);
                        await applyIdCardPhotoFile(file);
                      }}
                    />
                  )}
                  <div className="lms-id-seat-badge">
                    {submittedPass.seatNumber ? `SEAT: ${submittedPass.seatNumber}` : 'COUNTER SEAT'}
                  </div>
                </div>

                <div>
                  <div className="lms-id-name">{submittedPass.name}</div>
                  <div className="lms-id-course-pill">{submittedPass.course}</div>

                  <div className="lms-id-fields-grid">
                    <div className="lms-id-field">
                      <span>ID Number</span>
                      <strong>{submittedPass.regId}</strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Mobile</span>
                      <strong>+91 {submittedPass.phone}</strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Shift Slot</span>
                      <strong>{submittedPass.shift}</strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Plan &amp; Fee</span>
                      <strong>
                        {submittedPass.planName} · ₹{submittedPass.planPrice}
                        {submittedPass.couponDiscount ? ` (-₹${submittedPass.couponDiscount})` : ''}
                      </strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Valid From</span>
                      <strong>{submittedPass.formattedStartDate}</strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Valid Till</span>
                      <strong>{submittedPass.formattedExpiryDate}</strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Locker</span>
                      <strong>
                        {submittedPass.lockerRequired ? `Locker ✓ (+₹${LOCKER_FEE})` : 'Not Taken'}
                      </strong>
                    </div>
                    <div className="lms-id-field">
                      <span>Payment</span>
                      <strong>
                        {submittedPass.paymentMode}
                        {submittedPass.utr ? ` · UTR ${submittedPass.utr}` : ''}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* ID Card Footer */}
              <div className="lms-id-card-footer">
                <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.45 }}>
                  <div>
                    <strong style={{ color: '#7f1d1d' }}>Vidya Library · Om Vihar, Ghaziabad</strong>
                  </div>
                  <div>Helpline: +91 99998 93075 · vidyagroups.in</div>
                  <div style={{ fontSize: 10, color: '#92400e', marginTop: 2 }}>
                    Show this digital/printed ID card at library gate &amp; reception desk.
                  </div>
                </div>

                <div className="lms-id-qr-wrap">
                  <div
                    style={{
                      textAlign: 'center',
                      borderTop: '1px solid #94a3b8',
                      paddingTop: 3,
                      marginTop: 26,
                      fontSize: 9,
                      fontWeight: 700,
                      color: '#475569',
                      minWidth: 86,
                    }}
                  >
                    Desk Sign / Stamp
                  </div>
                  <img
                    src={buildIdCardQrUrl(submittedPass)}
                    alt="Vidya Library ID QR"
                    className="lms-id-qr"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lms-no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            <a
              href={buildOwnerWhatsAppLink(submittedPass)}
              target="_blank"
              rel="noreferrer"
              className="lms-btn lms-btn-green"
            >
              <MessageCircle size={16} /> Send Confirmation on WhatsApp
            </a>
            <button
              type="button"
              className="lms-btn lms-btn-primary"
              onClick={() => typeof window !== 'undefined' && window.print()}
            >
              <Printer size={16} /> Print / Download ID Card
            </button>
            <button
              type="button"
              className="lms-btn lms-btn-outline"
              onClick={resetForm}
            >
              New Registration
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
