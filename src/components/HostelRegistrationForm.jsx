import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bed,
  CheckCircle2,
  ClipboardCheck,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Upload,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import VidyaLogo from './Logo';
import StudentKycUploadGrid from './StudentKycUploadGrid';
import {
  HOSTEL_KYC_PHOTO_SLOTS,
  PAYMENT_PROOF_SLOT,
  isPrivateBlobUrl,
  uploadKycOrProofImage,
} from '../utils/imageUpload';
import {
  COOLING_OPTIONS,
  DEFAULT_HOSTEL_ROOMS,
  DEFAULT_HOSTEL_SETTINGS,
  HOSTEL_BUILDINGS,
  HOSTEL_TICKET_CATEGORIES,
  ROOM_TYPES,
  buildRoomBedLabels,
  formatFloorLabel,
  getRoomMonthlyBaseRent,
  normalizeFloorNumber,
  resolveHostelQrImage,
  sortHostelRooms,
  submitHostelAdmission,
  submitPublicHostelGatePass,
  submitPublicHostelRenewal,
  submitPublicHostelTicket,
  subscribePublicHostelStore,
} from '../services/hostelStore';
import { addDaysISO, formatDateDisplay, getTodayISO } from '../services/libraryStore';
import '../styles/library-lms.css';

function getResidentInitials(name) {
  const parts = String(name || 'VH')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildResidentIdQrUrl(pass) {
  const data = [
    'VIDYA BOYS HOSTEL PASS',
    `ID: ${pass.regId}`,
    `Name: ${pass.name}`,
    `Phone: +91 ${pass.phone}`,
    `Guardian: ${pass.guardianName} (+91 ${pass.guardianPhone})`,
    `Room/Bed: ${pass.roomNumber || 'Reception'} / ${pass.bedLabel || 'Allot at Desk'}`,
    `Due Date: ${pass.formattedDueDate}`,
  ].join(' | ');
  return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(data)}`;
}

export default function HostelRegistrationForm({
  defaultMode = 'admission',
  compact = false,
}) {
  const [storeState, setStoreState] = useState({
    settings: DEFAULT_HOSTEL_SETTINGS,
    rooms: DEFAULT_HOSTEL_ROOMS,
    occupiedBeds: {},
    availableBedsCount: 108,
    totalBeds: 108,
    mode: 'local',
    loading: false,
  });

  const [selectedBuilding, setSelectedBuilding] = useState('PG 1');
  const [selectedFloor, setSelectedFloor] = useState('all');

  const [portalMode, setPortalMode] = useState(defaultMode); // 'admission' | 'renewal' | 'support'
  const [supportKind, setSupportKind] = useState('ticket'); // 'ticket' | 'leave'
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kycAttempted, setKycAttempted] = useState(false);
  const kycSectionRef = useRef(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [submittedPass, setSubmittedPass] = useState(null);

  // URL renewal pre-fill
  const [renewInfo, setRenewInfo] = useState({
    regId: '',
    amount: 0,
    roomNumber: '',
    bedLabel: '',
    name: '',
  });
  const [renewUtr, setRenewUtr] = useState('');
  const [renewAmount, setRenewAmount] = useState('');
  const [renewScreenshot, setRenewScreenshot] = useState('');
  const [renewPreview, setRenewPreview] = useState('');
  const [renewDone, setRenewDone] = useState(false);

  // Complaint & Gate Pass state
  const [ticketForm, setTicketForm] = useState({
    regId: '',
    roomNumber: '',
    category: HOSTEL_TICKET_CATEGORIES[0],
    priority: 'medium',
    description: '',
    photo: '',
    photoPreview: '',
  });
  const [gatePassForm, setGatePassForm] = useState({
    regId: '',
    roomNumber: '',
    fromDate: getTodayISO(),
    returnDate: addDaysISO(getTodayISO(), 2),
    destination: '',
    reason: '',
  });
  const [supportDoneMsg, setSupportDoneMsg] = useState('');

  const [kycPreviews, setKycPreviews] = useState({
    studentPhoto: '',
    aadhaarFrontPhoto: '',
    aadhaarBackPhoto: '',
    guardianIdPhoto: '',
  });
  const [paymentPreview, setPaymentPreview] = useState('');

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    college: '',
    guardianName: '',
    guardianPhone: '',
    address: '',
    joinDate: getTodayISO(),
    roomType: 'double',
    coolingType: 'none',
    messIncluded: true,
    roomNumber: '',
    bedLabel: '',
    studentPhoto: '',
    aadhaarFrontPhoto: '',
    aadhaarBackPhoto: '',
    guardianIdPhoto: '',
    notes: '',
    paymentMode: 'Will Pay at Hostel Reception',
    utr: '',
    paymentScreenshot: '',
  });

  useEffect(() => {
    const unsub = subscribePublicHostelStore((snap) => setStoreState(snap));
    return unsub;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    queueMicrotask(() => {
      const qs = new URLSearchParams(window.location.search);
      const renewId = qs.get('renew') || '';
      const portalParam = qs.get('portal') || '';
      const roomTypeParam = qs.get('roomType') || '';
      if (renewId) {
        const amt = Number(qs.get('amt')) || 0;
        setRenewInfo({
          regId: renewId,
          amount: amt,
          roomNumber: qs.get('room') || '',
          bedLabel: qs.get('bed') || '',
          name: qs.get('name') || '',
        });
        if (amt > 0) setRenewAmount(String(amt));
        setPortalMode('renewal');
      } else if (portalParam === 'ticket') {
        setPortalMode('support');
        setSupportKind('ticket');
      } else if (portalParam === 'leave') {
        setPortalMode('support');
        setSupportKind('leave');
      } else if (ROOM_TYPES[roomTypeParam]) {
        setForm((prev) => ({ ...prev, roomType: roomTypeParam }));
      }
    });
  }, []);

  const { settings, rooms, occupiedBeds } = storeState;

  const pgOpenCounts = useMemo(() => {
    const counts = { all: 0 };
    for (const b of HOSTEL_BUILDINGS) counts[b] = 0;
    for (const r of rooms) {
      if (r.status === 'maintenance') continue;
      const b = String(r.building || 'PG 1');
      if (counts[b] === undefined) counts[b] = 0;
      const beds = Array.isArray(r.bedLabels)
        ? r.bedLabels
        : buildRoomBedLabels(r.roomNumber, r.roomType);
      const open = beds.filter((bed) => !occupiedBeds[bed]).length;
      counts[b] += open;
      counts.all += open;
    }
    return counts;
  }, [rooms, occupiedBeds]);

  const availableRoomTypes = useMemo(() => {
    const hasTriple = rooms.some((r) => r.status !== 'maintenance' && r.roomType === 'triple');
    return Object.values(ROOM_TYPES).filter((rt) => rt.id !== 'triple' || hasTriple);
  }, [rooms]);

  const availableFloors = useMemo(() => {
    const flSet = new Set();
    for (const r of rooms) {
      if (r.status === 'maintenance') continue;
      const b = String(r.building || 'PG 1');
      if (selectedBuilding !== 'all' && b !== selectedBuilding) continue;
      flSet.add(normalizeFloorNumber(r.floor, 0));
    }
    return Array.from(flSet).sort((a, b) => a - b);
  }, [rooms, selectedBuilding]);

  const floorsMap = useMemo(() => {
    const sorted = sortHostelRooms(rooms);
    const map = new Map();
    for (const r of sorted) {
      if (r.status === 'maintenance') continue;
      const b = String(r.building || 'PG 1');
      if (selectedBuilding !== 'all' && b !== selectedBuilding) continue;
      const fl = normalizeFloorNumber(r.floor, 0);
      if (selectedFloor !== 'all' && fl !== Number(selectedFloor)) continue;
      const key = `${b}__${fl}`;
      if (!map.has(key)) {
        map.set(key, { key, building: b, floor: fl, rooms: [] });
      }
      map.get(key).rooms.push(r);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.building !== b.building) {
        const ia = HOSTEL_BUILDINGS.indexOf(a.building);
        const ib = HOSTEL_BUILDINGS.indexOf(b.building);
        if (ia !== -1 && ib !== -1) return ia - ib;
        return a.building.localeCompare(b.building);
      }
      return a.floor - b.floor;
    });
  }, [rooms, selectedBuilding, selectedFloor]);

  const monthlyRent = getRoomMonthlyBaseRent(
    settings,
    form.roomType,
    form.coolingType,
    form.messIncluded
  );
  const securityDeposit = Number(settings.defaultSecurityDeposit || 0);
  const totalAdmissionPayable = monthlyRent + securityDeposit;
  const dueDateISO = addDaysISO(form.joinDate || getTodayISO(), settings.rentDurationDays || 30);

  const admissionQr = resolveHostelQrImage(
    { name: form.name || 'Student', regId: 'HOSTEL-NEW' },
    settings,
    totalAdmissionPayable
  );

  const effectiveRenewPayable =
    Number(renewAmount) || Number(renewInfo.amount) || Number(settings.roomRates.double) || 8000;
  const renewalQr = resolveHostelQrImage(
    { name: renewInfo.name || 'Resident', regId: renewInfo.regId || 'HOSTEL-RENT' },
    settings,
    effectiveRenewPayable
  );

  const handleField = (key, val) => {
    setError('');
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSelectBed = (room, bedLabel) => {
    if (occupiedBeds[bedLabel]) return;
    setError('');
    setForm((prev) => ({
      ...prev,
      roomNumber: room.roomNumber,
      bedLabel,
      roomType: ROOM_TYPES[room.roomType] ? room.roomType : prev.roomType,
      coolingType: COOLING_OPTIONS[room.coolingType] ? room.coolingType : prev.coolingType,
    }));
  };

  const validateStep1 = () => {
    if (!form.name.trim()) return 'Please enter student full name.';
    const digits = form.phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return 'Please enter a valid 10-digit Indian student mobile number.';
    }
    if (!form.guardianName.trim()) return 'Please enter Father / Guardian name.';
    const gDigits = form.guardianPhone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(gDigits)) {
      return 'Please enter a valid 10-digit Indian Guardian mobile number.';
    }
    if (form.bedLabel && occupiedBeds[form.bedLabel]) {
      return `Bed ${form.bedLabel} was just reserved. Please select another available bed.`;
    }
    const isValidImg = (val) =>
      typeof val === 'string' &&
      val.trim() !== '' &&
      ((val.length <= 1200 && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\/.+/.test(val)) ||
        (val.length <= 220000 && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)));
    const missingDocs = [];
    if (!isValidImg(form.studentPhoto)) missingDocs.push('Student Photo');
    if (!isValidImg(form.aadhaarFrontPhoto)) missingDocs.push('Aadhaar Front');
    if (!isValidImg(form.aadhaarBackPhoto)) missingDocs.push('Aadhaar Back');
    if (missingDocs.length > 0) {
      setKycAttempted(true);
      kycSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return `Mandatory documents required: Please capture or upload ${missingDocs.join(', ')} before continuing.`;
    }
    setKycAttempted(false);
    return '';
  };

  const handleContinuePayment = () => {
    const errMsg = validateStep1();
    if (errMsg) {
      setError(errMsg);
      return;
    }
    setStep(2);
  };

  const handleScreenshotUpload = async (e, targetMode = 'admission') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const result = await uploadKycOrProofImage(file, {
        ...PAYMENT_PROOF_SLOT,
        scope: 'hostel',
      });
      if (targetMode === 'renewal') {
        setRenewScreenshot(result.storedUrl);
        setRenewPreview(result.previewUrl);
      } else {
        setForm((prev) => ({ ...prev, paymentScreenshot: result.storedUrl }));
        setPaymentPreview(result.previewUrl);
      }
    } catch (err) {
      setError(err?.message || 'Unable to process image upload.');
    }
  };

  const handleTicketPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const result = await uploadKycOrProofImage(file, {
        field: 'ticketPhoto',
        kind: 'complaint-photo',
        scope: 'hostel',
        maxDim: 900,
        blobMaxChars: 260000,
        inlineMaxDim: 600,
        inlineMaxChars: 100000,
      });
      setTicketForm((prev) => ({
        ...prev,
        photo: result.storedUrl,
        photoPreview: result.previewUrl,
      }));
    } catch (err) {
      setError(err?.message || 'Unable to process complaint photo.');
    }
  };

  const handleAdmissionSubmit = async (e) => {
    e.preventDefault();
    const errMsg = validateStep1();
    if (errMsg) {
      setError(errMsg);
      setStep(1);
      return;
    }
    if (form.paymentMode === 'Paid via QR / UPI') {
      const rawUtr = form.utr.trim();
      const cleanUtr = form.utr.replace(/\D/g, '');
      if (rawUtr && cleanUtr.length !== 12) {
        setError('UTR / UPI Transaction ID must be exactly 12 digits.');
        return;
      }
      if (cleanUtr.length !== 12 && !form.paymentScreenshot) {
        setError('Enter 12-digit UTR or upload payment screenshot to verify UPI payment.');
        return;
      }
    }

    setBusy(true);
    setError('');
    try {
      const created = await submitHostelAdmission(form);
      setSubmittedPass(created);
      setStep(3);
    } catch (err) {
      setError(err?.message || 'Unable to submit hostel admission right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleRenewalSubmit = async (e) => {
    e.preventDefault();
    if (!renewInfo.regId.trim()) {
      setError('Please enter your Hostel Reg ID (e.g. VH-2026-1024).');
      return;
    }
    const rawUtr = renewUtr.trim();
    const cleanUtr = renewUtr.replace(/\D/g, '');
    if (rawUtr && cleanUtr.length !== 12) {
      setError('UTR / Transaction reference must be exactly 12 digits.');
      return;
    }
    if (cleanUtr.length !== 12 && !renewScreenshot) {
      setError('Please enter 12-digit UTR or upload your payment screenshot.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const utrText = cleanUtr.length === 12 ? cleanUtr : 'Screenshot Uploaded';
      await submitPublicHostelRenewal({
        regId: renewInfo.regId.trim(),
        utr: utrText,
        claimedAmount: effectiveRenewPayable,
        screenshot: renewScreenshot,
        notes: `Hostel Rent/Dues UTR: ${utrText} (₹${effectiveRenewPayable})${renewInfo.roomNumber ? ` · Room ${renewInfo.roomNumber}` : ''}`,
      });
      setRenewDone(true);
      const ownerPhone = String(settings.whatsappNumber || '919999993069').replace(/\D/g, '');
      const waMsg = [
        `Hello Vidya Boys Hostel Warden, I have paid my monthly rent/dues:`,
        `Reg ID: ${renewInfo.regId}`,
        ...(renewInfo.name ? [`Name: ${renewInfo.name}`] : []),
        ...(renewInfo.roomNumber ? [`Room / Bed: ${renewInfo.roomNumber} (${renewInfo.bedLabel || ''})`] : []),
        `Paid Amount: ₹${effectiveRenewPayable}`,
        `UTR / Ref: ${utrText}`,
      ].join('\n');
      if (typeof window !== 'undefined') {
        window.open(`https://wa.me/${ownerPhone}?text=${encodeURIComponent(waMsg)}`, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err?.message || 'Unable to submit rent payment proof.');
    } finally {
      setBusy(false);
    }
  };

  const handleSupportSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSupportDoneMsg('');
    try {
      if (supportKind === 'ticket') {
        const res = await submitPublicHostelTicket({
          regId: ticketForm.regId,
          roomNumber: ticketForm.roomNumber,
          category: ticketForm.category,
          priority: ticketForm.priority,
          description: ticketForm.description,
          photo: ticketForm.photo,
        });
        setSupportDoneMsg(
          `Complaint Ticket (${res.category}) logged for Room ${res.roomNumber}! Warden & maintenance team have received it.`
        );
        setTicketForm((prev) => ({ ...prev, description: '', photo: '', photoPreview: '' }));
      } else {
        if (String(gatePassForm.returnDate) < String(gatePassForm.fromDate)) {
          setError('Expected return date cannot be earlier than leave from-date.');
          return;
        }
        const gp = await submitPublicHostelGatePass(gatePassForm);
        setSupportDoneMsg(
          `Leave / Gate Pass request submitted for ${gp.fromDate} to ${gp.returnDate}. Warden approval will update your status automatically.`
        );
        setGatePassForm((prev) => ({ ...prev, destination: '', reason: '' }));
      }
    } catch (err) {
      setError(err?.message || 'Unable to submit request.');
    } finally {
      setBusy(false);
    }
  };

  const buildWardenWhatsAppUrl = (pass) => {
    const phone = String(settings.whatsappNumber || '919999993069').replace(/\D/g, '');
    const kycFlags = [
      pass.studentPhoto ? 'Photo ✓' : null,
      pass.aadhaarFrontPhoto ? 'Aadhaar Front ✓' : null,
      pass.aadhaarBackPhoto ? 'Aadhaar Back ✓' : null,
      pass.guardianIdPhoto ? 'Guardian ID ✓' : null,
    ].filter(Boolean);
    const msg = [
      `Hello Vidya Boys Hostel Warden, I submitted my online admission:`,
      `Reg ID: ${pass.regId}`,
      `Name: ${pass.name}`,
      `Student Phone: ${pass.phone}`,
      `Guardian: ${pass.guardianName} (${pass.guardianPhone})`,
      `Room / Bed: ${pass.roomNumber || 'Allot at Desk'} (${pass.bedLabel || 'Flexible'})`,
      `Preference: ${ROOM_TYPES[pass.roomType]?.label || pass.roomType} · ${COOLING_OPTIONS[pass.coolingType]?.label} · ${pass.messIncluded ? 'Mess Included' : 'Room Only'}`,
      `Monthly Rent: ₹${pass.monthlyRent} + Security Deposit: ₹${pass.securityDeposit}`,
      `Payment Mode: ${pass.paymentMode}${pass.utr ? ` | UTR: ${pass.utr}` : ''}`,
      ...(kycFlags.length ? [`KYC Uploaded: ${kycFlags.join(', ')}`] : []),
    ].join('\n');
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  const resetAdmissionForm = () => {
    setSubmittedPass(null);
    setKycPreviews({
      studentPhoto: '',
      aadhaarFrontPhoto: '',
      aadhaarBackPhoto: '',
      guardianIdPhoto: '',
    });
    setPaymentPreview('');
    setKycAttempted(false);
    setError('');
    setStep(1);
    setForm({
      name: '',
      phone: '',
      email: '',
      college: '',
      guardianName: '',
      guardianPhone: '',
      address: '',
      joinDate: getTodayISO(),
      roomType: 'double',
      coolingType: 'none',
      messIncluded: true,
      roomNumber: '',
      bedLabel: '',
      studentPhoto: '',
      aadhaarFrontPhoto: '',
      aadhaarBackPhoto: '',
      guardianIdPhoto: '',
      notes: '',
      paymentMode: 'Will Pay at Hostel Reception',
      utr: '',
      paymentScreenshot: '',
    });
  };

  return (
    <div className="lms-card hms-portal-card">
      <div className="lms-card-header">
        <div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--hostel-color)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            {settings.hostelName} · Self-Service Portal
          </span>
          <h3
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: compact ? 20 : 24,
              color: 'var(--text-dark)',
              marginTop: 2,
            }}
          >
            {portalMode === 'renewal'
              ? 'Pay Monthly Rent & Electricity Dues'
              : portalMode === 'support'
                ? 'Resident Helpdesk & Gate Pass'
                : 'Online Room Admission & Bed Booking'}
          </h3>
        </div>
        <span className="lms-badge lms-badge-active">
          {storeState.availableBedsCount} / {storeState.totalBeds} Beds Open
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="lms-tabs" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`lms-tab ${portalMode === 'admission' ? 'active hms-tab-active' : ''}`}
          onClick={() => {
            setError('');
            setPortalMode('admission');
          }}
        >
          <UserPlus size={15} /> New Admission
        </button>
        <button
          type="button"
          className={`lms-tab ${portalMode === 'renewal' ? 'active hms-tab-active' : ''}`}
          onClick={() => {
            setError('');
            setPortalMode('renewal');
          }}
        >
          <RefreshCw size={15} /> Pay Rent / Dues
        </button>
        <button
          type="button"
          className={`lms-tab ${portalMode === 'support' ? 'active hms-tab-active' : ''}`}
          onClick={() => {
            setError('');
            setPortalMode('support');
          }}
        >
          <Wrench size={15} /> Complaint / Gate Pass
        </button>
      </div>

      {error && <div className="lms-error">{error}</div>}

      {/* ── MODE 1: ONLINE ADMISSION (3 STEPS) ── */}
      {portalMode === 'admission' && (
        <>
          <div className="lms-step-pills">
            <span className={`lms-step-pill ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}>
              1. Student, Guardian &amp; Bed
            </span>
            <span className={`lms-step-pill ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}>
              2. Payment &amp; Verify
            </span>
            <span className={`lms-step-pill ${step === 3 ? 'done' : ''}`}>
              3. Digital Hostel Pass
            </span>
          </div>

          {step === 1 && (
            <div className="lms-form-grid">
              <div className="lms-field">
                <label htmlFor="hms-name">Student Full Name *</label>
                <input
                  id="hms-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter full name"
                  value={form.name}
                  onChange={(e) => handleField('name', e.target.value)}
                />
              </div>

              <div className="lms-field">
                <label htmlFor="hms-phone">Student Mobile (WhatsApp) *</label>
                <input
                  id="hms-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="10-digit WhatsApp number"
                  value={form.phone}
                  onChange={(e) => handleField('phone', e.target.value)}
                />
              </div>

              <div className="lms-field">
                <label htmlFor="hms-guardian-name">Father / Guardian Name *</label>
                <input
                  id="hms-guardian-name"
                  name="guardianName"
                  type="text"
                  placeholder="Guardian full name"
                  value={form.guardianName}
                  onChange={(e) => handleField('guardianName', e.target.value)}
                />
              </div>

              <div className="lms-field">
                <label htmlFor="hms-guardian-phone">Guardian Emergency Mobile *</label>
                <input
                  id="hms-guardian-phone"
                  name="guardianPhone"
                  type="tel"
                  placeholder="10-digit parent number"
                  value={form.guardianPhone}
                  onChange={(e) => handleField('guardianPhone', e.target.value)}
                />
              </div>

              <div className="lms-field">
                <label htmlFor="hms-college">College / Course / Company</label>
                <input
                  id="hms-college"
                  name="college"
                  type="text"
                  placeholder="e.g. ABES Engineering College, B.Tech"
                  value={form.college}
                  onChange={(e) => handleField('college', e.target.value)}
                />
              </div>

              <div className="lms-field">
                <label htmlFor="hms-email">Email Address (Optional)</label>
                <input
                  id="hms-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="student@email.com"
                  value={form.email}
                  onChange={(e) => handleField('email', e.target.value)}
                />
              </div>

              <div className="lms-field lms-form-full">
                <label htmlFor="hms-address">Permanent Home Address</label>
                <input
                  id="hms-address"
                  name="address"
                  type="text"
                  placeholder="Home town / district / pin code"
                  value={form.address}
                  onChange={(e) => handleField('address', e.target.value)}
                />
              </div>

              <div className="lms-field">
                <label htmlFor="hms-room-type">Room Occupancy Type</label>
                <select
                  id="hms-room-type"
                  name="roomType"
                  value={form.roomType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setError('');
                    setForm((prev) => {
                      const currRoom = rooms.find((r) => r.roomNumber === prev.roomNumber);
                      const mismatch = currRoom && currRoom.roomType !== nextType;
                      return {
                        ...prev,
                        roomType: nextType,
                        ...(mismatch ? { roomNumber: '', bedLabel: '' } : {}),
                      };
                    });
                  }}
                >
                  {availableRoomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.id === 'single' ? 'Single Room (1-Seater)' : rt.id === 'double' ? 'Double Sharing (2-Seater)' : rt.label} (₹{settings.roomRates[rt.id]}/mo base)
                    </option>
                  ))}
                </select>
              </div>

              <div className="lms-field">
                <label htmlFor="hms-join-date">Joining Date</label>
                <input
                  id="hms-join-date"
                  name="joinDate"
                  type="date"
                  value={form.joinDate}
                  onChange={(e) => handleField('joinDate', e.target.value)}
                />
              </div>

              <div className="lms-field lms-form-full">
                <div
                  style={{
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: 10,
                    padding: '10px 14px',
                    fontSize: 12.5,
                    color: '#166534',
                    fontWeight: 600,
                    lineHeight: 1.5,
                  }}
                >
                  ✓ 3-Time Pure Veg Mess Included · No Extra Charges · Electricity ₹{settings.electricityUnitRate}/unit · Same rates for PG 1 &amp; PG 2
                </div>
              </div>

              {/* Floor & Live Bed Picker */}
              <div className="lms-form-full hms-floor-picker">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 13 }}>
                    <Bed size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Select Preferred Room &amp; Bed (Live Availability)
                  </strong>
                  {form.bedLabel ? (
                    <button
                      type="button"
                      className="lms-btn lms-btn-outline lms-btn-sm"
                      onClick={() => setForm((p) => ({ ...p, roomNumber: '', bedLabel: '' }))}
                    >
                      Selected: {form.bedLabel} (Clear)
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Optional — or let Warden assign at arrival
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  {HOSTEL_BUILDINGS.map((pg) => (
                    <button
                      key={pg}
                      type="button"
                      className={`lms-filter-pill ${selectedBuilding === pg ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedBuilding(pg);
                        setSelectedFloor('all');
                      }}
                    >
                      {pg} ({pgOpenCounts[pg] ?? 0} Beds Free)
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`lms-filter-pill ${selectedBuilding === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedBuilding('all');
                      setSelectedFloor('all');
                    }}
                  >
                    All PGs ({pgOpenCounts.all ?? 0})
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  <button
                    type="button"
                    className={`lms-filter-pill ${selectedFloor === 'all' ? 'active' : ''}`}
                    onClick={() => setSelectedFloor('all')}
                  >
                    All Floors
                  </button>
                  {availableFloors.map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      className={`lms-filter-pill ${selectedFloor !== 'all' && Number(selectedFloor) === fl ? 'active' : ''}`}
                      onClick={() => setSelectedFloor(fl)}
                    >
                      {formatFloorLabel(fl)}
                    </button>
                  ))}
                </div>

                {floorsMap.map((group) => (
                  <div key={group.key} className="hms-floor-group">
                    <div className="hms-floor-title">
                      {selectedBuilding === 'all' ? `${group.building} · ` : ''}
                      {formatFloorLabel(group.floor)}
                    </div>
                    <div className="hms-rooms-mini-grid">
                      {group.rooms.map((rm) => {
                        const beds = Array.isArray(rm.bedLabels)
                          ? rm.bedLabels
                          : buildRoomBedLabels(rm.roomNumber, rm.roomType);
                        const seaterLabel =
                          rm.roomType === 'single'
                            ? '1-Seater'
                            : rm.roomType === 'triple'
                              ? '3-Seater'
                              : '2-Seater';
                        return (
                          <div key={rm.id} className="hms-room-mini-card">
                            <div className="hms-room-mini-head">
                              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                {rm.displayLabel || `Room ${rm.roomNumber}`}
                                {rm.hasBalcony && (
                                  <span className="hms-balcony-badge">Balcony</span>
                                )}
                              </strong>
                              <span>{seaterLabel}</span>
                            </div>
                            <div className="hms-bed-pills">
                              {beds.map((bed) => {
                                const isOccupied = Boolean(occupiedBeds[bed]);
                                const isSelected = form.bedLabel === bed;
                                return (
                                  <button
                                    key={bed}
                                    type="button"
                                    disabled={isOccupied}
                                    onClick={() => handleSelectBed(rm, bed)}
                                    className={`hms-bed-btn ${
                                      isOccupied ? 'occupied' : isSelected ? 'selected' : 'available'
                                    }`}
                                    title={isOccupied ? `${bed} Occupied` : `Select Bed ${bed}`}
                                  >
                                    {bed}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* 4-Slot Hostel KYC */}
              <div className="lms-form-full" ref={kycSectionRef}>
                <StudentKycUploadGrid
                  slots={HOSTEL_KYC_PHOTO_SLOTS}
                  scope="hostel"
                  idPrefix="hms-kyc-input"
                  accentColor="var(--hostel-color)"
                  requiredFields={['studentPhoto', 'aadhaarFrontPhoto', 'aadhaarBackPhoto']}
                  highlightMissing={kycAttempted}
                  title="Student Photo & Aadhaar Card (Mandatory *) · Guardian/College ID (Optional)"
                  subtitle="Student Photo + Aadhaar Front & Back are mandatory for admission. Guardian / College ID is optional."
                  values={{
                    studentPhoto: form.studentPhoto,
                    aadhaarFrontPhoto: form.aadhaarFrontPhoto,
                    aadhaarBackPhoto: form.aadhaarBackPhoto,
                    guardianIdPhoto: form.guardianIdPhoto,
                  }}
                  previews={kycPreviews}
                  onChangeField={(field, storedUrl, previewUrl) => {
                    setForm((prev) => ({ ...prev, [field]: storedUrl }));
                    setKycPreviews((prev) => ({ ...prev, [field]: previewUrl || '' }));
                  }}
                  onPreview={(slot, src) => setPreviewDoc({ label: slot.label, src })}
                  onError={setError}
                />
              </div>

              {/* Fee Summary Banner */}
              <div className="lms-form-full lms-validity-banner" style={{ borderColor: '#bfdbfe', background: '#eff6ff' }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--hostel-dark)' }}>
                    Monthly Rent: ₹{monthlyRent.toLocaleString('en-IN')}/mo (With Mess, No Extra Charges) · Refundable Security Deposit: ₹
                    {securityDeposit.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Next Rent Due: <strong>{formatDateDisplay(dueDateISO)}</strong> · Electricity billed at ₹{settings.electricityUnitRate}/unit by room meter split
                  </div>
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--hostel-color)' }}>
                  Admission Total: ₹{totalAdmissionPayable.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="lms-form-full" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                <button type="button" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }} onClick={handleContinuePayment}>
                  Continue to Payment <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <form onSubmit={handleAdmissionSubmit}>
              <div className="lms-qr-box">
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
                  <QrCode size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Total Admission Payable: ₹{totalAdmissionPayable.toLocaleString('en-IN')} (Rent ₹
                  {monthlyRent} + Deposit ₹{securityDeposit})
                </div>

                {admissionQr.qrUrl && (
                  <>
                    <img src={admissionQr.qrUrl} alt="Vidya Boys Hostel UPI QR" className="lms-qr-img" />
                    <p style={{ fontSize: 13, fontWeight: 600 }}>
                      Scan &amp; pay ₹{totalAdmissionPayable.toLocaleString('en-IN')} via UPI
                    </p>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      UPI ID: <strong>{admissionQr.upiId}</strong> ({admissionQr.payeeName})
                    </p>
                    {admissionQr.upiUri && (
                      <div style={{ marginTop: 10 }}>
                        <a href={admissionQr.upiUri} className="lms-btn lms-btn-primary lms-btn-sm" style={{ background: 'var(--hostel-color)' }}>
                          Pay in UPI App ↗
                        </a>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="lms-form-grid" style={{ marginTop: 14 }}>
                <div className="lms-field lms-form-full">
                  <label htmlFor="hms-pay-mode">Payment Mode</label>
                  <select
                    id="hms-pay-mode"
                    name="paymentMode"
                    value={form.paymentMode}
                    onChange={(e) => handleField('paymentMode', e.target.value)}
                  >
                    <option value="Will Pay at Hostel Reception">
                      Pay at Hostel Reception on Arrival (Reserve Bed Now)
                    </option>
                    <option value="Paid via QR / UPI">Paid Online via UPI / QR</option>
                  </select>
                </div>

                {form.paymentMode === 'Paid via QR / UPI' && (
                  <>
                    <div className="lms-field lms-form-full">
                      <label htmlFor="hms-utr">12-Digit UTR / UPI Ref No. *</label>
                      <input
                        id="hms-utr"
                        name="utr"
                        type="text"
                        placeholder="Enter 12-digit UTR number"
                        value={form.utr}
                        onChange={(e) => handleField('utr', e.target.value)}
                      />
                    </div>
                    <div className="lms-field lms-form-full">
                      <label htmlFor="hms-pay-ss">Upload Payment Screenshot (Optional)</label>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                        <label htmlFor="hms-pay-ss" className="lms-btn lms-btn-outline lms-btn-sm" style={{ cursor: 'pointer' }}>
                          <Upload size={14} /> {form.paymentScreenshot ? 'Change Screenshot' : 'Upload Screenshot'}
                          <input
                            id="hms-pay-ss"
                            name="paymentScreenshot"
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleScreenshotUpload(e, 'admission')}
                            style={{ display: 'none' }}
                          />
                        </label>
                        {form.paymentScreenshot && (
                          <img
                            src={paymentPreview || form.paymentScreenshot}
                            alt="Hostel UPI proof"
                            style={{ height: 48, borderRadius: 6, border: '1px solid var(--border)' }}
                          />
                        )}
                      </div>
                    </div>
                  </>
                )}

                <div className="lms-field lms-form-full">
                  <label htmlFor="hms-notes">Arrival Time / Special Request (Optional)</label>
                  <textarea
                    id="hms-notes"
                    name="notes"
                    rows={2}
                    placeholder="e.g. Arriving tomorrow morning at 10 AM..."
                    value={form.notes}
                    onChange={(e) => handleField('notes', e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                <button type="button" className="lms-btn lms-btn-outline" onClick={() => setStep(1)}>
                  <ArrowLeft size={14} /> Back
                </button>
                <button
                  type="submit"
                  className="lms-btn lms-btn-primary"
                  style={{ background: 'var(--hostel-color)' }}
                  disabled={busy}
                >
                  <CheckCircle2 size={15} />
                  {busy ? 'Submitting...' : 'Confirm Booking & Generate Hostel Pass'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && submittedPass && (() => {
            const passPhotoSrc =
              kycPreviews.studentPhoto ||
              (!isPrivateBlobUrl(submittedPass.studentPhoto) ? submittedPass.studentPhoto : '');
            return (
              <div className="lms-id-stage">
                <div className="lms-id-success-banner lms-no-print">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CheckCircle2 size={22} color="#16a34a" />
                    <div>
                      <h4 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: '#14532d' }}>
                        Admission Submitted! Your Hostel Resident Pass is Ready
                      </h4>
                      <p style={{ fontSize: 12, color: '#15803d' }}>
                        Save, screenshot, or print this pass to present at Vidya Boys Hostel reception.
                      </p>
                    </div>
                  </div>
                  <span className="lms-badge lms-badge-pending">
                    <ClipboardCheck size={13} /> Pending Warden Verification
                  </span>
                </div>

                <div className="lms-id-card-print-area">
                  <div className="lms-id-card hms-id-card">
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
                            VIDYA BOYS HOSTEL
                          </div>
                          <div style={{ fontSize: 11, color: '#dbeafe', marginTop: 2 }}>
                            PG 1 &amp; PG 2 · Om Vihar, Near ABES, Ghaziabad
                          </div>
                        </div>
                      </div>
                      <div className="lms-id-header-meta">
                        <span className="lms-id-tag">Hostel Resident Pass</span>
                        <span className="lms-id-reg-pill">{submittedPass.regId}</span>
                      </div>
                    </div>

                    <div className="lms-id-card-body">
                      <div className="lms-id-photo-col">
                        <div className="lms-id-photo-box">
                          {passPhotoSrc ? (
                            <img src={passPhotoSrc} alt={submittedPass.name} />
                          ) : (
                            <>
                              <span className="lms-id-initials">
                                {getResidentInitials(submittedPass.name)}
                              </span>
                              <span className="lms-id-photo-sub">Resident</span>
                            </>
                          )}
                        </div>
                        <div className="lms-id-seat-badge">
                          {submittedPass.bedLabel ? submittedPass.bedLabel : 'DESK ALLOTMENT'}
                        </div>
                      </div>

                      <div>
                        <div className="lms-id-name">{submittedPass.name}</div>
                        <div className="lms-id-course-pill">
                          {submittedPass.college || 'Hostel Resident'}
                        </div>

                        <div className="lms-id-fields-grid">
                          <div className="lms-id-field">
                            <span>Reg ID</span>
                            <strong>{submittedPass.regId}</strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Student Mobile</span>
                            <strong>+91 {submittedPass.phone}</strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Guardian</span>
                            <strong>
                              {submittedPass.guardianName} (+91 {submittedPass.guardianPhone})
                            </strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Room Type</span>
                            <strong>
                              {ROOM_TYPES[submittedPass.roomType]?.label || submittedPass.roomType}{' '}
                              {submittedPass.messIncluded ? '(Mess ✓)' : '(Room Only)'}
                            </strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Monthly Rent</span>
                            <strong>
                              ₹{Number(submittedPass.monthlyRent || 0).toLocaleString('en-IN')}/mo
                            </strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Security Deposit</span>
                            <strong>
                              ₹{Number(submittedPass.securityDeposit || 0).toLocaleString('en-IN')}
                            </strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Joining Date</span>
                            <strong>{submittedPass.formattedJoinDate}</strong>
                          </div>
                          <div className="lms-id-field">
                            <span>Next Rent Due</span>
                            <strong>{submittedPass.formattedDueDate}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lms-id-card-footer">
                      <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.45 }}>
                        <div>
                          <strong style={{ color: '#1e3a8a' }}>Vidya Boys Hostel · Om Vihar, Ghaziabad</strong>
                        </div>
                        <div>Warden Helpline: +91 99999 93069 · vidyagroups.in/hostel</div>
                        <div style={{ fontSize: 10, color: '#475569', marginTop: 2 }}>
                          Present this digital/printed pass at hostel reception.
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
                          Warden Sign / Stamp
                        </div>
                        <img
                          src={buildResidentIdQrUrl(submittedPass)}
                          alt="Vidya Boys Hostel Pass QR"
                          className="lms-id-qr"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lms-no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                  <a
                    href={buildWardenWhatsAppUrl(submittedPass)}
                    target="_blank"
                    rel="noreferrer"
                    className="lms-btn lms-btn-green"
                  >
                    <MessageCircle size={15} /> Notify Warden on WhatsApp
                  </a>
                  <button
                    type="button"
                    className="lms-btn lms-btn-primary"
                    onClick={() => typeof window !== 'undefined' && window.print()}
                  >
                    <Printer size={15} /> Print / Download Hostel Pass
                  </button>
                  <button
                    type="button"
                    className="lms-btn lms-btn-outline"
                    onClick={resetAdmissionForm}
                  >
                    New Admission
                  </button>
                </div>
              </div>
            );
          })()}
        </>
      )}

      {/* ── MODE 2: PAY RENT / DUES ── */}
      {portalMode === 'renewal' && (
        renewDone ? (
          <div className="lms-pass-card">
            <h4 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, marginBottom: 6 }}>
              Rent Payment Proof Submitted!
            </h4>
            <p style={{ fontSize: 13, color: 'var(--text-mid)', marginBottom: 14 }}>
              Your UTR reference for <strong>{renewInfo.regId}</strong> has been sent to the Warden Dashboard. Your rent cycle and electricity balance will update as soon as verified.
            </p>
            <button type="button" className="lms-btn lms-btn-outline" onClick={() => setRenewDone(false)}>
              Submit Another Payment
            </button>
          </div>
        ) : (
          <form onSubmit={handleRenewalSubmit}>
            <div className="lms-form-grid" style={{ marginBottom: 14 }}>
              <div className="lms-field">
                <label htmlFor="hms-renew-regid">Hostel Reg ID *</label>
                <input
                  id="hms-renew-regid"
                  name="renewRegId"
                  type="text"
                  placeholder="e.g. VH-2026-1024"
                  value={renewInfo.regId}
                  onChange={(e) => setRenewInfo((p) => ({ ...p, regId: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="hms-renew-amount">Payable Amount (₹) *</label>
                <input
                  id="hms-renew-amount"
                  name="renewAmount"
                  type="number"
                  placeholder="e.g. 8000"
                  value={renewAmount}
                  onChange={(e) => setRenewAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="lms-qr-box" style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                <QrCode size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Payable Hostel Rent &amp; Dues: ₹{effectiveRenewPayable.toLocaleString('en-IN')}
              </div>
              {renewalQr.qrUrl && (
                <>
                  <img src={renewalQr.qrUrl} alt="Hostel Rent QR" className="lms-qr-img" />
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    UPI ID: <strong>{renewalQr.upiId}</strong> ({renewalQr.payeeName})
                  </p>
                  {renewalQr.upiUri && (
                    <div style={{ marginTop: 8 }}>
                      <a href={renewalQr.upiUri} className="lms-btn lms-btn-primary lms-btn-sm" style={{ background: 'var(--hostel-color)' }}>
                        Pay ₹{effectiveRenewPayable} in UPI App ↗
                      </a>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="lms-field" style={{ marginBottom: 12 }}>
              <label htmlFor="hms-renew-utr">12-Digit UTR / Transaction Ref *</label>
              <input
                id="hms-renew-utr"
                name="renewUtr"
                type="text"
                placeholder="Enter 12-digit UTR number"
                value={renewUtr}
                onChange={(e) => setRenewUtr(e.target.value)}
              />
            </div>

            <div className="lms-field" style={{ marginBottom: 14 }}>
              <label htmlFor="hms-renew-ss">Or Upload Payment Screenshot</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <label htmlFor="hms-renew-ss" className="lms-btn lms-btn-outline lms-btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> {renewScreenshot ? 'Change Screenshot' : 'Upload Screenshot'}
                  <input
                    id="hms-renew-ss"
                    name="renewScreenshot"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleScreenshotUpload(e, 'renewal')}
                    style={{ display: 'none' }}
                  />
                </label>
                {renewScreenshot && (
                  <img
                    src={renewPreview || renewScreenshot}
                    alt="Rent receipt"
                    style={{ height: 48, borderRadius: 6, border: '1px solid var(--border)' }}
                  />
                )}
              </div>
            </div>

            <button type="submit" className="lms-btn lms-btn-green" style={{ width: '100%' }} disabled={busy}>
              <MessageCircle size={15} /> {busy ? 'Submitting...' : 'Submit Rent Proof & Notify Warden'}
            </button>
          </form>
        )
      )}

      {/* ── MODE 3: COMPLAINT / GATE PASS PORTAL ── */}
      {portalMode === 'support' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`lms-btn lms-btn-sm ${supportKind === 'ticket' ? 'lms-btn-primary' : 'lms-btn-outline'}`}
              onClick={() => {
                setSupportKind('ticket');
                setSupportDoneMsg('');
              }}
            >
              <ShieldAlert size={14} /> Maintenance Complaint
            </button>
            <button
              type="button"
              className={`lms-btn lms-btn-sm ${supportKind === 'leave' ? 'lms-btn-primary' : 'lms-btn-outline'}`}
              onClick={() => {
                setSupportKind('leave');
                setSupportDoneMsg('');
              }}
            >
              <ClipboardCheck size={14} /> Home Leave / Gate Pass
            </button>
          </div>

          {supportDoneMsg && (
            <div style={{ background: '#f0fdf4', border: '1px solid #86efac', color: '#166534', padding: 12, borderRadius: 10, fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
              ✅ {supportDoneMsg}
            </div>
          )}

          {supportKind === 'ticket' ? (
            <form onSubmit={handleSupportSubmit} className="lms-form-grid">
              <div className="lms-field">
                <label htmlFor="tkt-regid">Hostel Reg ID *</label>
                <input
                  id="tkt-regid"
                  name="ticketRegId"
                  type="text"
                  required
                  placeholder="e.g. VH-2026-1024"
                  value={ticketForm.regId}
                  onChange={(e) => setTicketForm((p) => ({ ...p, regId: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="tkt-room">Room Number *</label>
                <input
                  id="tkt-room"
                  name="ticketRoom"
                  type="text"
                  required
                  placeholder="e.g. 204"
                  value={ticketForm.roomNumber}
                  onChange={(e) => setTicketForm((p) => ({ ...p, roomNumber: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="tkt-cat">Issue Category</label>
                <select
                  id="tkt-cat"
                  name="ticketCategory"
                  value={ticketForm.category}
                  onChange={(e) => setTicketForm((p) => ({ ...p, category: e.target.value }))}
                >
                  {HOSTEL_TICKET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="lms-field">
                <label htmlFor="tkt-priority">Urgency Priority</label>
                <select
                  id="tkt-priority"
                  name="ticketPriority"
                  value={ticketForm.priority}
                  onChange={(e) => setTicketForm((p) => ({ ...p, priority: e.target.value }))}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High (Urgent)</option>
                </select>
              </div>
              <div className="lms-field lms-form-full">
                <label htmlFor="tkt-desc">Problem Description *</label>
                <textarea
                  id="tkt-desc"
                  name="ticketDesc"
                  rows={3}
                  required
                  placeholder="Explain the issue (e.g., Fan regulator not working / WiFi slow on 2nd floor)"
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div className="lms-field lms-form-full">
                <label htmlFor="tkt-photo">Attach Issue Photo (Optional)</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label htmlFor="tkt-photo" className="lms-btn lms-btn-outline lms-btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} /> Upload Photo
                    <input
                      id="tkt-photo"
                      name="ticketPhoto"
                      type="file"
                      accept="image/*"
                      onChange={handleTicketPhoto}
                      style={{ display: 'none' }}
                    />
                  </label>
                  {ticketForm.photoPreview && (
                    <img src={ticketForm.photoPreview} alt="Complaint preview" style={{ height: 48, borderRadius: 6 }} />
                  )}
                </div>
              </div>
              <div className="lms-form-full">
                <button type="submit" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }} disabled={busy}>
                  {busy ? 'Sending...' : 'Submit Maintenance Ticket'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSupportSubmit} className="lms-form-grid">
              <div className="lms-field">
                <label htmlFor="gp-regid">Hostel Reg ID *</label>
                <input
                  id="gp-regid"
                  name="gpRegId"
                  type="text"
                  required
                  placeholder="e.g. VH-2026-1024"
                  value={gatePassForm.regId}
                  onChange={(e) => setGatePassForm((p) => ({ ...p, regId: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="gp-room">Room Number *</label>
                <input
                  id="gp-room"
                  name="gpRoom"
                  type="text"
                  required
                  placeholder="e.g. 102"
                  value={gatePassForm.roomNumber}
                  onChange={(e) => setGatePassForm((p) => ({ ...p, roomNumber: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="gp-from">Leave From Date *</label>
                <input
                  id="gp-from"
                  name="gpFromDate"
                  type="date"
                  required
                  value={gatePassForm.fromDate}
                  onChange={(e) => setGatePassForm((p) => ({ ...p, fromDate: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="gp-return">Expected Return Date *</label>
                <input
                  id="gp-return"
                  name="gpReturnDate"
                  type="date"
                  required
                  value={gatePassForm.returnDate}
                  onChange={(e) => setGatePassForm((p) => ({ ...p, returnDate: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="gp-dest">Destination / City *</label>
                <input
                  id="gp-dest"
                  name="gpDestination"
                  type="text"
                  required
                  placeholder="e.g. Home — Lucknow"
                  value={gatePassForm.destination}
                  onChange={(e) => setGatePassForm((p) => ({ ...p, destination: e.target.value }))}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="gp-reason">Reason *</label>
                <input
                  id="gp-reason"
                  name="gpReason"
                  type="text"
                  required
                  placeholder="e.g. Weekend / Family Function"
                  value={gatePassForm.reason}
                  onChange={(e) => setGatePassForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </div>
              <div className="lms-form-full">
                <button type="submit" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }} disabled={busy}>
                  {busy ? 'Requesting...' : 'Request Leave / Gate Pass'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {previewDoc && (
        <div
          className="lms-modal-backdrop"
          onClick={() => setPreviewDoc(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.label}`}
        >
          <div className="lms-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="lms-modal-head">
              <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18 }}>
                {previewDoc.label}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                aria-label="Close preview"
              >
                <X size={20} />
              </button>
            </div>
            <div className="lms-modal-body" style={{ alignItems: 'center' }}>
              <img
                src={previewDoc.src}
                alt={previewDoc.label}
                style={{
                  maxWidth: '100%',
                  maxHeight: '72vh',
                  objectFit: 'contain',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
