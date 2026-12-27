import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { deleteRemoteBlobUrls, isRemoteBlobUrl } from '../utils/imageUpload';

const STORAGE_STUDENTS_KEY = 'vidya_lms_students_v1';
const STORAGE_SETTINGS_KEY = 'vidya_lms_settings_v1';
const STORAGE_AUDIT_KEY = 'vidya_lms_audit_v1';
const STORAGE_INIT_KEY = 'vidya_lms_initialized_v1';
const LOCAL_EVENT_NAME = 'vidya-lms-change';

const SECRET_SETTING_KEYS = [
  'whatsappPhoneNumberId',
  'whatsappAccessToken',
  'whatsappTemplateName',
  'whatsappWebhookUrl',
];

function stripSecretsFromSettings(settings) {
  const clean = { ...settings };
  for (const key of SECRET_SETTING_KEYS) {
    delete clean[key];
  }
  delete clean.adminPassword;
  return clean;
}

function extractSecretsFromSettings(settings) {
  return {
    whatsappPhoneNumberId: String(settings?.whatsappPhoneNumberId || '').trim(),
    whatsappAccessToken: String(settings?.whatsappAccessToken || '').trim(),
    whatsappTemplateName: String(settings?.whatsappTemplateName || '').trim(),
    whatsappWebhookUrl: String(settings?.whatsappWebhookUrl || '').trim(),
  };
}

export const LIBRARY_SHIFT_OPTIONS = [
  'Morning (12 Hr)',
  'Morning (10 Hr)',
  'Morning (6 Hr)',
  'Night (12 Hr)',
  'Full Day (24 Hr)',
];

const LEGACY_SHIFT_MAP = {
  'Morning (6 AM – 2 PM)': 'Morning (12 Hr)',
  'Evening (2 PM – 10 PM)': 'Morning (12 Hr)',
  'Night (10 PM – 6 AM)': 'Night (12 Hr)',
  '24×7 Full Access': 'Full Day (24 Hr)',
};

export const ONLINE_COUPON_MARKUP = 200;
export const LOCKER_FEE = 100;

const SHIFT_BASE_PRICES = {
  monthly: {
    'Night (12 Hr)': 499,
    'Morning (6 Hr)': 499,
    'Morning (10 Hr)': 699,
    'Morning (12 Hr)': 799,
    'Full Day (24 Hr)': 1199,
  },
  quarterly: {
    'Night (12 Hr)': 1349,
    'Morning (6 Hr)': 1349,
    'Morning (10 Hr)': 1899,
    'Morning (12 Hr)': 2199,
    'Full Day (24 Hr)': 2699,
  },
  halfyearly: {
    'Night (12 Hr)': 2599,
    'Morning (6 Hr)': 2599,
    'Morning (10 Hr)': 3599,
    'Morning (12 Hr)': 4199,
    'Full Day (24 Hr)': 4999,
  },
};

export function normalizeShiftLabel(rawShift) {
  const trimmed = String(rawShift || '').trim();
  if (!trimmed) return LIBRARY_SHIFT_OPTIONS[0];
  return LEGACY_SHIFT_MAP[trimmed] || trimmed;
}

export function getShiftPlanPrice(plan, shift, { isOnlineForm = false } = {}) {
  const normalizedShift = normalizeShiftLabel(shift);
  const planId = plan?.id || 'monthly';
  const defaultFullDay = SHIFT_BASE_PRICES[planId]?.['Full Day (24 Hr)'] || Number(plan?.price) || 1199;
  const shiftDefault = SHIFT_BASE_PRICES[planId]?.[normalizedShift];

  let baseActualPrice;
  if (plan?.shiftPrices && Number(plan.shiftPrices[normalizedShift]) > 0) {
    baseActualPrice = Number(plan.shiftPrices[normalizedShift]);
  } else if (shiftDefault) {
    const configuredFull = Number(plan?.price) || defaultFullDay;
    if (configuredFull !== defaultFullDay && defaultFullDay > 0) {
      baseActualPrice = Math.max(1, Math.round((shiftDefault * configuredFull) / defaultFullDay));
    } else {
      baseActualPrice = shiftDefault;
    }
  } else {
    baseActualPrice = Number(plan?.price) || 1199;
  }

  return isOnlineForm ? baseActualPrice + ONLINE_COUPON_MARKUP : baseActualPrice;
}

export const ALLOWED_ADMIN_EMAIL = 'vidyalibrary2026@gmail.com';

export const DEFAULT_LIBRARY_SETTINGS = {
  settingsVersion: 4,
  totalSeats: 85,
  reminderDaysBefore: 3,
  enableQrPaymentStep: true,
  qrCodeDataUrl: '',
  upiId: '9999893075@ptyes',
  upiPayeeName: 'Vidya Library',
  whatsappNumber: '919999893075',
  whatsappAccountName: 'Vidya Library',
  whatsappAutoMode: 'manual_link',
  whatsappPhoneNumberId: '',
  whatsappAccessToken: '',
  whatsappTemplateName: '',
  whatsappWebhookUrl: '',
  renewalBaseUrl: 'https://www.vidyagroups.in/library-register',
  plans: [
    { id: 'monthly', name: 'Monthly (1 Month)', durationDays: 30, price: 1199 },
    { id: 'quarterly', name: '3 Months Plan', durationDays: 90, price: 2699 },
    { id: 'halfyearly', name: '6 Months Plan', durationDays: 180, price: 4999 },
  ],
  reminderTemplate: [
    '*Vidya Library — Fee Renewal Reminder*',
    '',
    'Hello *{name}*,',
    'Gentle reminder regarding your library membership:',
    '',
    '• *Seat No:* {seat}',
    '• *Plan:* {plan}',
    '• *Valid Till:* {expiryDate} ({daysNote})',
    '• *Renewal Fee:* ₹{amount}',
    '',
    'Kindly pay *₹{amount}* on time to keep your dedicated seat reserved.',
    '',
    '*Pay Online via QR Code:*',
    '{paymentLink}',
    '',
    'Thank you,',
    '*Vidya Library*',
  ].join('\n'),
};

// ── Date Helpers (Local Time YYYY-MM-DD) ──────────────────────────────────────

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function getTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function addDaysISO(startISO, days) {
  const base = parseISODate(startISO) || new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + Number(days || 0));
  return `${next.getFullYear()}-${pad2(next.getMonth() + 1)}-${pad2(next.getDate())}`;
}

export function parseISODate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function diffDaysISO(targetISO, baseISO = getTodayISO()) {
  const target = parseISODate(targetISO);
  const base = parseISODate(baseISO);
  if (!target || !base) return 0;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - base.getTime()) / msPerDay);
}

export function formatDateDisplay(iso) {
  const d = parseISODate(iso);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getISTDateKey(isoOrDate = new Date()) {
  const parsed = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return getTodayISO();
  try {
    return parsed.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  } catch {
    return getTodayISO();
  }
}

export function getISTDayUtcRange(dateKey) {
  const cleanKey = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))
    ? String(dateKey)
    : getISTDateKey();
  const start = new Date(`${cleanKey}T00:00:00.000+05:30`);
  const end = new Date(`${cleanKey}T23:59:59.999+05:30`);
  return {
    dateKey: cleanKey,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function formatAuditDateTimeIST(isoString) {
  if (!isoString || typeof isoString !== 'string') return '—';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  try {
    return `${parsed.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })} IST`;
  } catch {
    return isoString.replace('T', ' ').slice(0, 19);
  }
}

export function getSeatLabels(totalSeats = 50) {
  const count = Math.max(1, Math.min(200, Number(totalSeats) || 50));
  return Array.from({ length: count }, (_, idx) => `S-${pad2(idx + 1)}`);
}

// ── Settings & Plan Helpers ───────────────────────────────────────────────────

export function mergeSettings(raw) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const isOldVersion = Number(safe.settingsVersion || 1) < 2;
  const wasOldTemplate =
    Number(safe.settingsVersion || 1) < 4 &&
    (!safe.reminderTemplate || !String(safe.reminderTemplate).includes('\n'));
  const plans =
    Array.isArray(safe.plans) && safe.plans.length > 0
      ? safe.plans.map((p, idx) => ({
          ...DEFAULT_LIBRARY_SETTINGS.plans[idx % DEFAULT_LIBRARY_SETTINGS.plans.length],
          ...p,
          durationDays: Number(p.durationDays) || 30,
          price: Number(p.price) || 0,
        }))
      : DEFAULT_LIBRARY_SETTINGS.plans;

  const merged = {
    ...DEFAULT_LIBRARY_SETTINGS,
    ...safe,
    settingsVersion: 4,
    reminderTemplate: wasOldTemplate
      ? DEFAULT_LIBRARY_SETTINGS.reminderTemplate
      : safe.reminderTemplate || DEFAULT_LIBRARY_SETTINGS.reminderTemplate,
    renewalBaseUrl:
      !safe.renewalBaseUrl || String(safe.renewalBaseUrl).includes('vidyagroups.com')
        ? DEFAULT_LIBRARY_SETTINGS.renewalBaseUrl
        : String(safe.renewalBaseUrl).trim(),
    upiId: safe.upiId?.trim() ? safe.upiId.trim() : DEFAULT_LIBRARY_SETTINGS.upiId,
    upiPayeeName: safe.upiPayeeName?.trim()
      ? safe.upiPayeeName.trim()
      : DEFAULT_LIBRARY_SETTINGS.upiPayeeName,
    totalSeats:
      isOldVersion && (!safe.totalSeats || Number(safe.totalSeats) === 50)
        ? 85
        : Number(safe.totalSeats) || DEFAULT_LIBRARY_SETTINGS.totalSeats,
    reminderDaysBefore:
      safe.reminderDaysBefore !== undefined && safe.reminderDaysBefore !== null
        ? Number(safe.reminderDaysBefore)
        : DEFAULT_LIBRARY_SETTINGS.reminderDaysBefore,
    enableQrPaymentStep:
      typeof safe.enableQrPaymentStep === 'boolean'
        ? safe.enableQrPaymentStep
        : DEFAULT_LIBRARY_SETTINGS.enableQrPaymentStep,
    plans,
  };
  delete merged.adminPassword;
  return merged;
}

export function findPlan(settings, planId) {
  const plans = settings?.plans || DEFAULT_LIBRARY_SETTINGS.plans;
  return plans.find((p) => p.id === planId) || plans[0];
}

// ── Enrichment & Dashboard Metrics ────────────────────────────────────────────

export function computeExpectedOnlinePricing(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const merged = mergeSettings(settings);
  const planObj = findPlan(merged, student?.planId);
  const shiftLabel = normalizeShiftLabel(student?.shift);
  const onlineBasePrice = getShiftPlanPrice(planObj, shiftLabel, { isOnlineForm: true });
  const lockerFee = student?.lockerRequired ? LOCKER_FEE : 0;
  const rawDiscount = Math.round(Number(student?.couponDiscount) || 0);
  const expectedCode = rawDiscount > 0 ? `VIDYA${rawDiscount}` : '';
  const validDiscount =
    rawDiscount >= 100 &&
    rawDiscount <= 200 &&
    String(student?.couponCode || '').trim() === expectedCode
      ? rawDiscount
      : 0;
  const expectedPlanPrice = Math.max(1, onlineBasePrice + lockerFee - validDiscount);
  const expectedExpiryDate = student?.startDate
    ? addDaysISO(student.startDate, planObj.durationDays)
    : '';
  return {
    planObj,
    onlineBasePrice,
    lockerFee,
    validDiscount,
    expectedPlanPrice,
    expectedExpiryDate,
  };
}

export function enrichStudent(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const merged = mergeSettings(settings);
  const today = getTodayISO();
  const expected = computeExpectedOnlinePricing(student, merged);
  const planObj = expected.planObj;
  const daysRemaining = diffDaysISO(student.expiryDate, today);

  let computedStatus;
  if (student.lifecycleStatus === 'left') {
    computedStatus = 'left';
  } else if (student.lifecycleStatus === 'pending') {
    computedStatus = 'pending';
  } else if (daysRemaining < 0) {
    computedStatus = 'overdue';
  } else if (daysRemaining <= merged.reminderDaysBefore) {
    computedStatus = 'expiring_soon';
  } else {
    computedStatus = 'active';
  }

  let daysNote;
  if (computedStatus === 'left') {
    daysNote = student.leftDate ? `Left on ${formatDateDisplay(student.leftDate)}` : 'Left library';
  } else if (computedStatus === 'pending') {
    daysNote = 'Awaiting admin approval';
  } else if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    daysNote = `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`;
  } else if (daysRemaining === 0) {
    daysNote = 'Expires today';
  } else if (daysRemaining === 1) {
    daysNote = '1 day left';
  } else {
    daysNote = `${daysRemaining} days left`;
  }

  const planPrice = Number(student.planPrice ?? planObj.price);
  const totalPaid = Array.isArray(student.payments)
    ? student.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    : Number(student.amountPaid) || 0;
  const lastPaymentAmount =
    Array.isArray(student.payments) && student.payments.length > 0
      ? Number(student.payments[student.payments.length - 1].amount) || 0
      : 0;
  const balanceDue =
    student.lifecycleStatus === 'active'
      ? Math.max(0, planPrice - lastPaymentAmount)
      : 0;

  const isPending = student.lifecycleStatus === 'pending';
  const feeMismatch = isPending && planPrice !== expected.expectedPlanPrice;
  const expiryMismatch =
    isPending && Boolean(student.startDate) && student.expiryDate !== expected.expectedExpiryDate;
  const paidTampered =
    isPending &&
    ((Array.isArray(student.payments) && student.payments.length > 0) ||
      Number(student.amountPaid) > 0);
  const isSecurityFlagged = feeMismatch || expiryMismatch || paidTampered;

  return {
    ...student,
    shift: normalizeShiftLabel(student.shift),
    planObj,
    planName: student.planName || planObj.name,
    planPrice,
    daysRemaining,
    computedStatus,
    daysNote,
    totalPaid,
    lastPaymentAmount,
    balanceDue,
    isSecurityFlagged,
    expectedFee: expected.expectedPlanPrice,
    expectedExpiryDate: expected.expectedExpiryDate,
    remindedToday: student.lastReminderDate === today,
    formattedStartDate: formatDateDisplay(student.startDate),
    formattedExpiryDate: formatDateDisplay(student.expiryDate),
  };
}

export function computeDashboardMetrics(enrichedStudents, settings = DEFAULT_LIBRARY_SETTINGS) {
  const merged = mergeSettings(settings);
  const currentMonth = getTodayISO().slice(0, 7);

  let studyingActive = 0;
  let expiringSoon = 0;
  let feeDue = 0;
  let pending = 0;
  let left = 0;
  let monthlyCollection = 0;
  let monthlyUpiCollection = 0;
  let monthlyCashCollection = 0;
  let estimatedDueAmount = 0;

  const occupiedSeats = {};

  for (const st of enrichedStudents) {
    if (st.computedStatus === 'active') studyingActive += 1;
    else if (st.computedStatus === 'expiring_soon') {
      expiringSoon += 1;
      estimatedDueAmount += Number(st.planPrice) || 0;
    } else if (st.computedStatus === 'overdue') {
      feeDue += 1;
      estimatedDueAmount += Number(st.planPrice) || 0;
    } else if (st.computedStatus === 'pending') {
      pending += 1;
    } else if (st.computedStatus === 'left') {
      left += 1;
    }

    if (st.computedStatus === 'active' && st.balanceDue > 0) {
      estimatedDueAmount += st.balanceDue;
    }

    if (st.lifecycleStatus !== 'left' && st.seatNumber) {
      occupiedSeats[st.seatNumber] = st;
    }

    if (Array.isArray(st.payments)) {
      for (const p of st.payments) {
        if (typeof p.date === 'string' && p.date.startsWith(currentMonth)) {
          const amt = Number(p.amount) || 0;
          monthlyCollection += amt;
          const m = String(p.mode || '').toLowerCase();
          if (m.includes('cash') || m.includes('counter') || m.includes('desk')) {
            monthlyCashCollection += amt;
          } else {
            monthlyUpiCollection += amt;
          }
        }
      }
    }
  }

  const activeCount = studyingActive + expiringSoon + feeDue;
  const occupiedCount = Object.keys(occupiedSeats).length;
  const availableSeatsCount = Math.max(0, merged.totalSeats - occupiedCount);

  return {
    activeCount,
    studyingActive,
    expiringSoon,
    feeDue,
    pending,
    left,
    occupiedSeats,
    occupiedCount,
    availableSeatsCount,
    monthlyCollection,
    monthlyUpiCollection,
    monthlyCashCollection,
    estimatedDueAmount,
  };
}

// ── Local Storage & Seed Helpers ──────────────────────────────────────────────

function buildDemoSeedStudents() {
  const today = getTodayISO();
  const y = today.slice(0, 4);
  return [
    {
      id: 'demo-1',
      regId: `VL-${y}-1024`,
      name: 'Aarav Sharma',
      phone: '9871234501',
      email: 'aarav.sharma@example.com',
      course: 'UPSC Aspirant',
      shift: 'Full Day (24 Hr)',
      planId: 'quarterly',
      planName: '3 Months Plan',
      planPrice: 2699,
      seatNumber: 'S-01',
      lockerRequired: true,
      startDate: addDaysISO(today, -72),
      expiryDate: addDaysISO(today, 18),
      lifecycleStatus: 'active',
      paymentMode: 'QR / UPI',
      utr: '432819044112',
      amountPaid: 2699,
      payments: [{ date: addDaysISO(today, -72), amount: 2699, mode: 'QR / UPI', note: '3 Months admission' }],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Regular morning-to-night reader',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-2',
      regId: `VL-${y}-1031`,
      name: 'Priya Verma',
      phone: '9871234502',
      email: 'priya.verma@example.com',
      course: 'SSC / Banking',
      shift: 'Morning (12 Hr)',
      planId: 'monthly',
      planName: 'Monthly (1 Month)',
      planPrice: 1199,
      seatNumber: 'S-04',
      lockerRequired: false,
      startDate: addDaysISO(today, -28),
      expiryDate: addDaysISO(today, 2),
      lifecycleStatus: 'active',
      paymentMode: 'QR / UPI',
      utr: '432980112233',
      amountPaid: 1199,
      payments: [{ date: addDaysISO(today, -28), amount: 1199, mode: 'QR / UPI', note: 'Monthly renewal' }],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Expires in 2 days',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-3',
      regId: `VL-${y}-1038`,
      name: 'Rohan Chauhan',
      phone: '9871234503',
      email: 'rohan.chauhan@example.com',
      course: 'College Student',
      shift: 'Full Day (24 Hr)',
      planId: 'monthly',
      planName: 'Monthly (1 Month)',
      planPrice: 1199,
      seatNumber: 'S-07',
      lockerRequired: true,
      startDate: addDaysISO(today, -29),
      expiryDate: addDaysISO(today, 1),
      lifecycleStatus: 'active',
      paymentMode: 'Cash / Counter',
      utr: '',
      amountPaid: 1199,
      payments: [{ date: addDaysISO(today, -29), amount: 1199, mode: 'Cash / Counter', note: 'Counter fee' }],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Expires tomorrow',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-4',
      regId: `VL-${y}-1019`,
      name: 'Neha Singh',
      phone: '9871234504',
      email: 'neha.singh@example.com',
      course: 'UPSC Aspirant',
      shift: 'Morning (12 Hr)',
      planId: 'monthly',
      planName: 'Monthly (1 Month)',
      planPrice: 1199,
      seatNumber: 'S-11',
      lockerRequired: false,
      startDate: addDaysISO(today, -34),
      expiryDate: addDaysISO(today, -4),
      lifecycleStatus: 'active',
      paymentMode: 'QR / UPI',
      utr: '431100229988',
      amountPaid: 1199,
      payments: [{ date: addDaysISO(today, -34), amount: 1199, mode: 'QR / UPI', note: 'Monthly fee' }],
      lastReminderDate: '',
      reminderCount: 1,
      notes: 'Fee overdue by 4 days',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-5',
      regId: `VL-${y}-1045`,
      name: 'Karan Mehta',
      phone: '9871234505',
      email: 'karan.mehta@example.com',
      course: 'CA / Medical / Other',
      shift: 'Full Day (24 Hr)',
      planId: 'halfyearly',
      planName: '6 Months Plan',
      planPrice: 4999,
      seatNumber: 'S-15',
      lockerRequired: true,
      startDate: addDaysISO(today, -14),
      expiryDate: addDaysISO(today, 166),
      lifecycleStatus: 'active',
      paymentMode: 'QR / UPI',
      utr: '434400998877',
      amountPaid: 4999,
      payments: [{ date: addDaysISO(today, -14), amount: 4999, mode: 'QR / UPI', note: '6 Months plan' }],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Paid full 6 months upfront',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-6',
      regId: `VL-${y}-1052`,
      name: 'Ankit Yadav',
      phone: '9871234506',
      email: 'ankit.yadav@example.com',
      course: 'SSC / Banking',
      shift: 'Morning (12 Hr)',
      planId: 'quarterly',
      planName: '3 Months Plan',
      planPrice: 2699,
      seatNumber: 'S-19',
      lockerRequired: false,
      startDate: today,
      expiryDate: addDaysISO(today, 90),
      lifecycleStatus: 'pending',
      paymentMode: 'QR / UPI',
      utr: '435512349876',
      amountPaid: 2699,
      payments: [],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Online registration waiting verification',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-7',
      regId: `VL-${y}-1055`,
      name: 'Simran Kaur',
      phone: '9871234507',
      email: 'simran.kaur@example.com',
      course: 'College Student',
      shift: 'Morning (12 Hr)',
      planId: 'monthly',
      planName: 'Monthly (1 Month)',
      planPrice: 1199,
      seatNumber: 'S-22',
      lockerRequired: false,
      startDate: today,
      expiryDate: addDaysISO(today, 30),
      lifecycleStatus: 'pending',
      paymentMode: 'Pay at Library Counter',
      utr: '',
      amountPaid: 0,
      payments: [],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Will pay at counter on arrival',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-8',
      regId: `VL-${y}-0982`,
      name: 'Vikram Rawat',
      phone: '9871234508',
      email: 'vikram.rawat@example.com',
      course: 'Working Professional',
      shift: 'Night (12 Hr)',
      planId: 'monthly',
      planName: 'Monthly (1 Month)',
      planPrice: 1199,
      seatNumber: '',
      previousSeat: 'S-09',
      lockerRequired: false,
      startDate: addDaysISO(today, -65),
      expiryDate: addDaysISO(today, -35),
      leftDate: addDaysISO(today, -32),
      lifecycleStatus: 'left',
      paymentMode: 'Cash / Counter',
      utr: '',
      amountPaid: 1199,
      payments: [{ date: addDaysISO(today, -65), amount: 1199, mode: 'Cash / Counter', note: 'Previous month' }],
      lastReminderDate: '',
      reminderCount: 0,
      notes: 'Completed exam, vacated seat S-09',
      createdAt: new Date().toISOString(),
    },
  ];
}

function ensureLocalInitialized() {
  if (typeof window === 'undefined' || isFirebaseConfigured()) return;
  try {
    if (!window.localStorage.getItem(STORAGE_INIT_KEY)) {
      window.localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(buildDemoSeedStudents()));
      window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(DEFAULT_LIBRARY_SETTINGS));
      window.localStorage.setItem(STORAGE_INIT_KEY, '1');
    }
  } catch {
    // Ignore private-mode storage errors
  }
}

function readLocalStudents() {
  if (typeof window === 'undefined') return [];
  ensureLocalInitialized();
  try {
    const raw = window.localStorage.getItem(STORAGE_STUDENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalStudents(students) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(students));
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME));
  } catch {
    throw new Error('Browser local storage is full. Connect Vercel Blob / Firebase or clear old demo entries.');
  }
}

function readLocalSettings() {
  if (typeof window === 'undefined') return DEFAULT_LIBRARY_SETTINGS;
  ensureLocalInitialized();
  try {
    const raw = window.localStorage.getItem(STORAGE_SETTINGS_KEY);
    return mergeSettings(raw ? JSON.parse(raw) : DEFAULT_LIBRARY_SETTINGS);
  } catch {
    return DEFAULT_LIBRARY_SETTINGS;
  }
}

function writeLocalSettings(settings) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(mergeSettings(settings)));
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME));
}

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `stu-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateRegId() {
  const year = getTodayISO().slice(0, 4);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `VL-${year}-${rand}`;
}

let firestoreReady = false;

function readLocalAuditLogs() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_AUDIT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalAuditLogs(logs) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_AUDIT_KEY, JSON.stringify(logs.slice(0, 2000)));
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME));
  } catch {
    // ignore storage quota errors on audit log
  }
}

function buildSnapshot(
  students,
  settings,
  mode,
  loading = false,
  error = '',
  cloudSetupNeeded = false,
  auditLogs = []
) {
  const mergedSettings = mergeSettings(settings);
  const enriched = students.map((s) => enrichStudent(s, mergedSettings));
  const metrics = computeDashboardMetrics(enriched, mergedSettings);
  return {
    students: enriched,
    settings: mergedSettings,
    metrics,
    auditLogs,
    mode,
    loading,
    error,
    cloudSetupNeeded,
  };
}

export async function writeLibraryAuditLog(action, summary, meta = {}) {
  const nowISO = new Date().toISOString();
  const entry = {
    id: generateId(),
    action: String(action || 'action'),
    summary: String(summary || ''),
    meta,
    adminEmail: ALLOWED_ADMIN_EMAIL,
    dateKey: getISTDateKey(nowISO),
    createdAt: nowISO,
  };

  if (!isFirebaseConfigured() || !firestoreReady) {
    const prev = readLocalAuditLogs();
    writeLocalAuditLogs([entry, ...prev].slice(0, 2000));
    return entry;
  }

  try {
    const services = await getFirebaseServices();
    if (!services) return entry;
    const { db, auth, firestoreModule } = services;
    const currentEmail = String(auth?.currentUser?.email || '').toLowerCase();
    if (currentEmail !== ALLOWED_ADMIN_EMAIL) return entry;
    await firestoreModule.setDoc(
      firestoreModule.doc(db, 'library_audit_logs', entry.id),
      entry
    );
  } catch {
    // Audit logging should never crash primary admin mutation
  }
  return entry;
}

export async function fetchOlderAuditLogs({
  collectionName = 'library_audit_logs',
  beforeCreatedAt,
  pageSize = 100,
} = {}) {
  const safeCollection =
    collectionName === 'hostel_audit_logs' ? 'hostel_audit_logs' : 'library_audit_logs';
  if (!beforeCreatedAt) return { logs: [], hasMore: false };

  if (!isFirebaseConfigured()) {
    const key = safeCollection === 'hostel_audit_logs' ? 'vidya_hms_audit_v1' : STORAGE_AUDIT_KEY;
    try {
      const raw = window.localStorage.getItem(key);
      const all = raw ? JSON.parse(raw) : [];
      const older = (Array.isArray(all) ? all : []).filter(
        (l) => String(l.createdAt || '') < String(beforeCreatedAt)
      );
      return {
        logs: older.slice(0, pageSize),
        hasMore: older.length > pageSize,
      };
    } catch {
      return { logs: [], hasMore: false };
    }
  }

  const services = await getFirebaseServices();
  if (!services) return { logs: [], hasMore: false };
  const { db, firestoreModule } = services;
  const q = firestoreModule.query(
    firestoreModule.collection(db, safeCollection),
    firestoreModule.where('createdAt', '<', beforeCreatedAt),
    firestoreModule.orderBy('createdAt', 'desc'),
    firestoreModule.limit(pageSize)
  );
  const snap = await firestoreModule.getDocs(q);
  const logs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return { logs, hasMore: snap.docs.length >= pageSize };
}

export async function fetchAuditLogsByISTDate({
  collectionName = 'library_audit_logs',
  dateKey,
} = {}) {
  const safeCollection =
    collectionName === 'hostel_audit_logs' ? 'hostel_audit_logs' : 'library_audit_logs';
  const { startIso, endIso, dateKey: cleanKey } = getISTDayUtcRange(dateKey);

  if (!isFirebaseConfigured()) {
    const key = safeCollection === 'hostel_audit_logs' ? 'vidya_hms_audit_v1' : STORAGE_AUDIT_KEY;
    try {
      const raw = window.localStorage.getItem(key);
      const all = raw ? JSON.parse(raw) : [];
      return (Array.isArray(all) ? all : []).filter(
        (l) => (l.dateKey || getISTDateKey(l.createdAt)) === cleanKey
      );
    } catch {
      return [];
    }
  }

  const services = await getFirebaseServices();
  if (!services) return [];
  const { db, firestoreModule } = services;
  const q = firestoreModule.query(
    firestoreModule.collection(db, safeCollection),
    firestoreModule.where('createdAt', '>=', startIso),
    firestoreModule.where('createdAt', '<=', endIso),
    firestoreModule.orderBy('createdAt', 'desc'),
    firestoreModule.limit(500)
  );
  const snap = await firestoreModule.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function exportAuditLogsToCSV(logs = [], filenamePrefix = 'vidya-audit-log') {
  if (typeof window === 'undefined') return;
  const headers = ['Timestamp (IST)', 'Date (IST)', 'Action', 'Summary', 'Admin'];
  const escapeCSV = (val) => {
    const rawStr = String(val ?? '');
    const safeStr = /^[=+\-@\t\r]/.test(rawStr) ? `'${rawStr}` : rawStr;
    if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
      return `"${safeStr.replaceAll('"', '""')}"`;
    }
    return safeStr;
  };
  const rows = logs.map((log) => [
    formatAuditDateTimeIST(log.createdAt),
    log.dateKey || getISTDateKey(log.createdAt),
    log.action || '',
    log.summary || '',
    log.adminEmail || '',
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCSV).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${getISTDateKey()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function syncLibraryPublicOccupancy(studentsList = null, settingsInput = null) {
  if (!isFirebaseConfigured() || !firestoreReady) return;
  try {
    const services = await getFirebaseServices();
    if (!services) return;
    const { db, auth, firestoreModule } = services;
    if (String(auth?.currentUser?.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
      return;
    }

    let sourceStudents = studentsList;
    if (!Array.isArray(sourceStudents)) {
      const snap = await firestoreModule.getDocs(
        firestoreModule.collection(db, 'library_students')
      );
      sourceStudents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    const merged = settingsInput ? mergeSettings(settingsInput) : await getCurrentSettings();
    const occupiedSeats = Array.from(
      new Set(
        sourceStudents
          .filter((s) => s.lifecycleStatus !== 'left' && s.seatNumber)
          .map((s) => String(s.seatNumber))
      )
    ).sort();

    await firestoreModule.setDoc(
      firestoreModule.doc(db, 'library_public', 'occupancy'),
      {
        occupiedSeats,
        totalSeats: merged.totalSeats,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Public occupancy sync only runs for authenticated admin
  }
}

// ── Subscriptions (Zero-Trust Public vs Admin) ────────────────────────────────

export function subscribePublicLibraryStore(listener) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const emitLocalPublic = (cloudSetupNeeded = false) => {
    const snap = buildSnapshot(
      readLocalStudents(),
      readLocalSettings(),
      'local',
      false,
      '',
      cloudSetupNeeded
    );
    listener({
      settings: snap.settings,
      occupiedSeats: snap.metrics.occupiedSeats,
      availableSeatsCount: snap.metrics.availableSeatsCount,
      totalSeats: snap.settings.totalSeats,
      mode: 'local',
      loading: false,
      error: '',
      cloudSetupNeeded,
    });
  };

  if (!isFirebaseConfigured()) {
    queueMicrotask(() => emitLocalPublic(false));
    const onLocal = () => emitLocalPublic(false);
    const onStorage = (e) => {
      if (!e.key || e.key === STORAGE_STUDENTS_KEY || e.key === STORAGE_SETTINGS_KEY) {
        emitLocalPublic(false);
      }
    };
    window.addEventListener(LOCAL_EVENT_NAME, onLocal);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, onLocal);
      window.removeEventListener('storage', onStorage);
    };
  }

  let active = true;
  let unsubSettings = null;
  let unsubOccupancy = null;
  let latestSettings = DEFAULT_LIBRARY_SETTINGS;
  let latestOccupiedList = [];
  let publicTotalSeats = DEFAULT_LIBRARY_SETTINGS.totalSeats;
  let settingsLoaded = false;

  const emitPublicFirebase = () => {
    if (!active) return;
    const merged = mergeSettings(latestSettings);
    const effectiveTotal = Number(publicTotalSeats || merged.totalSeats) || merged.totalSeats;
    const occupiedSeats = {};
    for (const seat of latestOccupiedList) {
      if (seat) occupiedSeats[seat] = true;
    }
    listener({
      settings: merged,
      occupiedSeats,
      availableSeatsCount: Math.max(0, effectiveTotal - Object.keys(occupiedSeats).length),
      totalSeats: effectiveTotal,
      mode: 'firebase',
      loading: !settingsLoaded,
      error: '',
      cloudSetupNeeded: false,
    });
  };

  queueMicrotask(emitPublicFirebase);

  getFirebaseServices()
    .then((services) => {
      if (!active || !services) return;
      const { db, firestoreModule } = services;
      const { doc, onSnapshot } = firestoreModule;

      unsubSettings = onSnapshot(
        doc(db, 'library_config', 'settings'),
        (docSnap) => {
          if (!active) return;
          firestoreReady = true;
          settingsLoaded = true;
          latestSettings = docSnap.exists()
            ? mergeSettings(docSnap.data())
            : DEFAULT_LIBRARY_SETTINGS;
          publicTotalSeats = latestSettings.totalSeats;
          emitPublicFirebase();
        },
        () => {
          if (!active) return;
          emitLocalPublic(true);
        }
      );

      unsubOccupancy = onSnapshot(
        doc(db, 'library_public', 'occupancy'),
        (occSnap) => {
          if (!active) return;
          firestoreReady = true;
          if (occSnap.exists()) {
            const occ = occSnap.data() || {};
            latestOccupiedList = Array.isArray(occ.occupiedSeats) ? occ.occupiedSeats : [];
            if (Number(occ.totalSeats) > 0) {
              publicTotalSeats = Number(occ.totalSeats);
            }
          }
          emitPublicFirebase();
        },
        () => {
          // Safe fallback: empty map if occupancy doc not created yet
          emitPublicFirebase();
        }
      );
    })
    .catch(() => {
      if (active) emitLocalPublic(true);
    });

  return () => {
    active = false;
    if (unsubSettings) unsubSettings();
    if (unsubOccupancy) unsubOccupancy();
  };
}

export function subscribeLibraryStore(listener) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const emitLocalSnapshot = (cloudSetupNeeded = false) => {
    const snap = buildSnapshot(
      readLocalStudents(),
      readLocalSettings(),
      'local',
      false,
      '',
      cloudSetupNeeded,
      readLocalAuditLogs()
    );
    listener(snap);
  };

  if (!isFirebaseConfigured()) {
    queueMicrotask(() => emitLocalSnapshot(false));
    const onLocal = () => emitLocalSnapshot(false);
    const onStorage = (e) => {
      if (!e.key || e.key === STORAGE_STUDENTS_KEY || e.key === STORAGE_SETTINGS_KEY || e.key === STORAGE_AUDIT_KEY) {
        emitLocalSnapshot(false);
      }
    };
    window.addEventListener(LOCAL_EVENT_NAME, onLocal);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, onLocal);
      window.removeEventListener('storage', onStorage);
    };
  }

  let active = true;
  let unsubStudents = null;
  let unsubSettings = null;
  let unsubSecrets = null;
  let unsubRenewals = null;
  let unsubAudit = null;
  let latestStudents = [];
  let latestPublicSettings = DEFAULT_LIBRARY_SETTINGS;
  let latestSecrets = {};
  let latestRenewals = [];
  let latestAuditLogs = [];
  let lastSyncedOccupancyKey = '';

  const mergePendingRenewalsIntoStudents = (studentsList, renewalsList) => {
    const pendingByReg = new Map();
    for (const r of renewalsList) {
      if (r.status === 'pending' && r.regId && !pendingByReg.has(r.regId)) {
        pendingByReg.set(r.regId, r);
      }
    }
    return studentsList.map((st) => {
      const matched = pendingByReg.get(st.regId);
      if (!matched) return st;
      return {
        ...st,
        pendingRenewalId: matched.id,
        pendingRenewalUtr: matched.utr || st.pendingRenewalUtr || '',
        pendingRenewalScreenshot: matched.screenshot || st.pendingRenewalScreenshot || '',
        pendingRenewalPlanId: matched.planId || st.pendingRenewalPlanId || st.planId,
        pendingRenewalNotes: matched.notes || '',
      };
    });
  };

  const emitAdminFirebase = () => {
    if (!active) return;
    const combinedSettings = mergeSettings({ ...latestPublicSettings, ...latestSecrets });
    const studentsWithRenewals = mergePendingRenewalsIntoStudents(latestStudents, latestRenewals);
    listener(
      buildSnapshot(
        studentsWithRenewals,
        combinedSettings,
        'firebase',
        false,
        '',
        false,
        latestAuditLogs
      )
    );
  };

  queueMicrotask(() => {
    if (active) {
      listener(
        buildSnapshot(
          readLocalStudents(),
          readLocalSettings(),
          firestoreReady ? 'firebase' : 'local',
          !firestoreReady,
          '',
          false,
          readLocalAuditLogs()
        )
      );
    }
  });

  const setupTimer = setTimeout(() => {
    if (active && !firestoreReady) {
      emitLocalSnapshot(true);
    }
  }, 3500);

  const onLocalWhileFallback = () => {
    if (active && !firestoreReady) {
      emitLocalSnapshot(true);
    }
  };
  window.addEventListener(LOCAL_EVENT_NAME, onLocalWhileFallback);

  getFirebaseServices()
    .then((services) => {
      if (!active || !services) return;
      const { db, firestoreModule } = services;
      const { collection, doc, onSnapshot, query, orderBy, limit } = firestoreModule;

      const studentsQuery = query(
        collection(db, 'library_students'),
        orderBy('createdAt', 'desc')
      );

      unsubStudents = onSnapshot(
        studentsQuery,
        (snap) => {
          if (!active) return;
          firestoreReady = true;
          clearTimeout(setupTimer);
          latestStudents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const occKey = `${latestPublicSettings.totalSeats}:${latestStudents
            .filter((s) => s.lifecycleStatus !== 'left' && s.seatNumber)
            .map((s) => s.seatNumber)
            .sort()
            .join(',')}`;
          if (occKey !== lastSyncedOccupancyKey) {
            lastSyncedOccupancyKey = occKey;
            syncLibraryPublicOccupancy(latestStudents, latestPublicSettings);
          }
          emitAdminFirebase();
        },
        () => {
          if (!active) return;
          firestoreReady = false;
          clearTimeout(setupTimer);
          emitLocalSnapshot(true);
        }
      );

      unsubSettings = onSnapshot(
        doc(db, 'library_config', 'settings'),
        (docSnap) => {
          if (!active) return;
          latestPublicSettings = docSnap.exists()
            ? mergeSettings(docSnap.data())
            : DEFAULT_LIBRARY_SETTINGS;
          if (firestoreReady) {
            emitAdminFirebase();
          }
        },
        () => {
          if (!active) return;
          if (!firestoreReady) {
            emitLocalSnapshot(true);
          }
        }
      );

      unsubSecrets = onSnapshot(
        doc(db, 'library_config', 'secrets'),
        (secSnap) => {
          if (!active) return;
          latestSecrets = secSnap.exists() ? extractSecretsFromSettings(secSnap.data()) : {};
          if (firestoreReady) emitAdminFirebase();
        },
        () => {}
      );

      unsubRenewals = onSnapshot(
        query(collection(db, 'library_renewals'), orderBy('createdAt', 'desc'), limit(100)),
        (renSnap) => {
          if (!active) return;
          latestRenewals = renSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (firestoreReady) emitAdminFirebase();
        },
        () => {}
      );

      unsubAudit = onSnapshot(
        query(collection(db, 'library_audit_logs'), orderBy('createdAt', 'desc'), limit(100)),
        (audSnap) => {
          if (!active) return;
          latestAuditLogs = audSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (firestoreReady) emitAdminFirebase();
        },
        () => {}
      );
    })
    .catch(() => {
      if (!active) return;
      firestoreReady = false;
      clearTimeout(setupTimer);
      emitLocalSnapshot(true);
    });

  return () => {
    active = false;
    clearTimeout(setupTimer);
    window.removeEventListener(LOCAL_EVENT_NAME, onLocalWhileFallback);
    if (unsubStudents) unsubStudents();
    if (unsubSettings) unsubSettings();
    if (unsubSecrets) unsubSecrets();
    if (unsubRenewals) unsubRenewals();
    if (unsubAudit) unsubAudit();
  };
}

// ── Internal Data Writers ─────────────────────────────────────────────────────

async function getCurrentSettings() {
  if (!isFirebaseConfigured() || !firestoreReady) return readLocalSettings();
  const services = await getFirebaseServices();
  if (!services) return DEFAULT_LIBRARY_SETTINGS;
  const { db, firestoreModule } = services;
  const snap = await firestoreModule.getDoc(firestoreModule.doc(db, 'library_config', 'settings'));
  return snap.exists() ? mergeSettings(snap.data()) : DEFAULT_LIBRARY_SETTINGS;
}

async function getStudentById(studentId) {
  if (!isFirebaseConfigured() || !firestoreReady) {
    return readLocalStudents().find((s) => s.id === studentId) || null;
  }
  const services = await getFirebaseServices();
  if (!services) return null;
  const { db, firestoreModule } = services;
  const snap = await firestoreModule.getDoc(firestoreModule.doc(db, 'library_students', studentId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function saveStudentRecord(student) {
  if (!isFirebaseConfigured() || !firestoreReady) {
    const list = readLocalStudents();
    const idx = list.findIndex((s) => s.id === student.id);
    if (idx >= 0) {
      list[idx] = student;
    } else {
      list.unshift(student);
    }
    writeLocalStudents(list);
    return student;
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const { doc, setDoc } = firestoreModule;
  const { id, ...payload } = student;
  await setDoc(doc(db, 'library_students', id), payload, { merge: true });
  return student;
}

export async function submitPublicLibraryRenewal({
  regId,
  planId = 'monthly',
  utr = '',
  screenshot = '',
  notes = '',
} = {}) {
  const cleanRegId = String(regId || '').trim();
  const cleanUtr = String(utr || '').trim();
  const cleanPlanId = ['monthly', 'quarterly', 'halfyearly'].includes(planId) ? planId : 'monthly';
  if (!cleanRegId) throw new Error('Registration ID is required.');
  if (!cleanUtr) throw new Error('UTR or screenshot reference is required.');

  if (!isFirebaseConfigured() || !firestoreReady) {
    const list = readLocalStudents();
    const target = list.find((s) => String(s.regId || '').toLowerCase() === cleanRegId.toLowerCase());
    if (target) {
      await updateStudentDetails(target.id, {
        pendingRenewalUtr: cleanUtr,
        pendingRenewalScreenshot: screenshot || '',
        pendingRenewalPlanId: cleanPlanId,
        notes: `${target.notes ? `${target.notes} | ` : ''}${notes || `Renewal UTR: ${cleanUtr}`}`,
      });
    }
    return { id: generateId(), regId: cleanRegId, planId: cleanPlanId, utr: cleanUtr, status: 'pending' };
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const payload = {
    regId: cleanRegId.slice(0, 40),
    planId: cleanPlanId,
    utr: cleanUtr.slice(0, 40),
    screenshot: String(screenshot || ''),
    notes: String(notes || '').slice(0, 500),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const renewalId = generateId();
  await firestoreModule.setDoc(
    firestoreModule.doc(db, 'library_renewals', renewalId),
    payload
  );
  return { id: renewalId, ...payload };
}

export async function submitStudentRegistration(formData) {
  if (
    !String(formData.studentPhoto || '').trim() ||
    !String(formData.aadhaarFrontPhoto || '').trim() ||
    !String(formData.aadhaarBackPhoto || '').trim()
  ) {
    throw new Error(
      'Student Photo and Aadhaar Card (Front & Back) are mandatory for online registration.'
    );
  }
  const settings = await getCurrentSettings();
  const plan = findPlan(settings, formData.planId);
  const startDate = formData.startDate || getTodayISO();
  const expiryDate = addDaysISO(startDate, plan.durationDays);

  const normalizedShift = normalizeShiftLabel(formData.shift);
  const onlineBasePrice = getShiftPlanPrice(plan, normalizedShift, { isOnlineForm: true });
  const lockerRequired = Boolean(formData.lockerRequired);
  const lockerFee = lockerRequired ? LOCKER_FEE : 0;
  const rawDiscount = Math.round(Number(formData.couponDiscount) || 0);
  const expectedCouponCode = rawDiscount > 0 ? `VIDYA${rawDiscount}` : '';
  const discount =
    rawDiscount >= 100 &&
    rawDiscount <= 200 &&
    String(formData.couponCode || '').trim() === expectedCouponCode
      ? rawDiscount
      : 0;
  const finalPrice = Math.max(1, onlineBasePrice + lockerFee - discount);
  const effectiveMode =
    formData.paymentMode || 'Will Pay at Library Desk / Counter';
  const claimedAmount = effectiveMode === 'Paid via QR / UPI' ? finalPrice : 0;

  const student = {
    id: generateId(),
    regId: generateRegId(),
    name: String(formData.name || '').trim(),
    phone: String(formData.phone || '').replace(/\D/g, '').slice(-10),
    email: String(formData.email || '').trim(),
    course: formData.course || 'UPSC Aspirant',
    shift: normalizedShift,
    planId: plan.id,
    planName: plan.name,
    basePlanPrice: onlineBasePrice,
    couponCode: discount > 0 ? String(formData.couponCode || '').trim() : '',
    couponDiscount: discount,
    planPrice: finalPrice,
    seatNumber: formData.seatNumber || '',
    lockerRequired,
    lockerFee,
    startDate,
    expiryDate,
    lifecycleStatus: 'pending',
    paymentMode: effectiveMode,
    utr: String(formData.utr || '').trim(),
    paymentScreenshot: String(formData.paymentScreenshot || ''),
    studentPhoto: String(formData.studentPhoto || ''),
    aadhaarFrontPhoto: String(formData.aadhaarFrontPhoto || ''),
    aadhaarBackPhoto: String(formData.aadhaarBackPhoto || ''),
    claimedAmount,
    amountPaid: 0,
    payments: [],
    lastReminderDate: '',
    reminderCount: 0,
    notes: String(formData.notes || '').trim(),
    createdAt: new Date().toISOString(),
  };

  await saveStudentRecord(student);
  return enrichStudent(student, settings);
}

export async function createWalkInStudent(formData) {
  const settings = await getCurrentSettings();
  const plan = findPlan(settings, formData.planId);
  const normalizedShift = normalizeShiftLabel(formData.shift);
  const defaultShiftFee = getShiftPlanPrice(plan, normalizedShift, { isOnlineForm: false });
  const lockerRequired = Boolean(formData.lockerRequired);
  const lockerFee = lockerRequired ? LOCKER_FEE : 0;
  const startDate = formData.startDate || getTodayISO();
  const expiryDate = formData.expiryDate || addDaysISO(startDate, plan.durationDays);
  const effectivePrice =
    Number(formData.customFee) > 0 ? Number(formData.customFee) : defaultShiftFee + lockerFee;
  const amountPaid =
    formData.amountPaid !== undefined && formData.amountPaid !== ''
      ? Number(formData.amountPaid)
      : effectivePrice;

  const payments =
    amountPaid > 0
      ? [
          {
            date: startDate,
            amount: amountPaid,
            mode: formData.paymentMode || 'Cash / Counter',
            note: `${plan.name} admission`,
          },
        ]
      : [];

  const student = {
    id: generateId(),
    regId: generateRegId(),
    name: String(formData.name || '').trim(),
    phone: String(formData.phone || '').replace(/\D/g, '').slice(-10),
    email: String(formData.email || '').trim(),
    course: formData.course || 'UPSC Aspirant',
    shift: normalizedShift,
    planId: plan.id,
    planName: plan.name,
    planPrice: effectivePrice,
    seatNumber: formData.seatNumber || '',
    lockerRequired,
    lockerFee,
    startDate,
    expiryDate,
    lifecycleStatus: 'active',
    paymentMode: formData.paymentMode || 'Cash / Counter',
    utr: String(formData.utr || '').trim(),
    paymentScreenshot: String(formData.paymentScreenshot || ''),
    studentPhoto: String(formData.studentPhoto || ''),
    aadhaarFrontPhoto: String(formData.aadhaarFrontPhoto || ''),
    aadhaarBackPhoto: String(formData.aadhaarBackPhoto || ''),
    amountPaid,
    payments,
    lastReminderDate: '',
    reminderCount: 0,
    notes: String(formData.notes || '').trim(),
    createdAt: new Date().toISOString(),
  };

  await saveStudentRecord(student);
  await syncLibraryPublicOccupancy(null, settings);
  await writeLibraryAuditLog('walkin', `Added walk-in student ${student.name} (${student.regId})`, {
    seatNumber: student.seatNumber,
    planPrice: student.planPrice,
  });
  return enrichStudent(student, settings);
}

export async function approveStudentRegistration(
  studentId,
  {
    seatNumber,
    customFee,
    amountPaid,
    startDate,
    paymentMode,
    utr,
    lockerRequired,
    studentPhoto,
    aadhaarFrontPhoto,
    aadhaarBackPhoto,
  } = {}
) {
  const existing = await getStudentById(studentId);
  if (!existing) throw new Error('Student record not found');

  const settings = await getCurrentSettings();
  const plan = findPlan(settings, existing.planId);
  const effectiveStart = startDate || existing.startDate || getTodayISO();
  const effectiveExpiry = addDaysISO(effectiveStart, plan.durationDays);
  const effectiveLocker =
    lockerRequired !== undefined ? Boolean(lockerRequired) : Boolean(existing.lockerRequired);
  const expected = computeExpectedOnlinePricing(
    { ...existing, lockerRequired: effectiveLocker },
    settings
  );
  const effectivePrice =
    Number(customFee) > 0
      ? Number(customFee)
      : existing.lifecycleStatus === 'pending'
        ? expected.expectedPlanPrice
        : Number(existing.planPrice || plan.price);
  const paidNum =
    amountPaid !== undefined && amountPaid !== ''
      ? Math.max(0, Number(amountPaid) || 0)
      : 0;
  const rawMode = String(paymentMode || existing.paymentMode || 'QR / UPI').toLowerCase();
  const effectiveMode =
    rawMode.includes('cash') || rawMode.includes('counter') || rawMode.includes('desk')
      ? 'Cash / Counter'
      : 'QR / UPI';

  const basePayments =
    existing.lifecycleStatus === 'pending'
      ? []
      : Array.isArray(existing.payments)
        ? [...existing.payments]
        : [];
  const payments =
    paidNum > 0
      ? [
          ...basePayments,
          {
            date: getTodayISO(),
            amount: paidNum,
            mode: effectiveMode,
            note: `${plan.name} verified & activated${utr ? ` (UTR: ${utr})` : ''}`,
          },
        ]
      : basePayments;

  const updated = {
    ...existing,
    seatNumber: seatNumber !== undefined ? seatNumber : existing.seatNumber,
    lockerRequired: effectiveLocker,
    lockerFee: effectiveLocker ? LOCKER_FEE : 0,
    planPrice: effectivePrice,
    startDate: effectiveStart,
    expiryDate: effectiveExpiry,
    lifecycleStatus: 'active',
    paymentMode: effectiveMode,
    utr: utr !== undefined ? utr : existing.utr,
    studentPhoto: studentPhoto !== undefined ? studentPhoto : existing.studentPhoto || '',
    aadhaarFrontPhoto:
      aadhaarFrontPhoto !== undefined ? aadhaarFrontPhoto : existing.aadhaarFrontPhoto || '',
    aadhaarBackPhoto:
      aadhaarBackPhoto !== undefined ? aadhaarBackPhoto : existing.aadhaarBackPhoto || '',
    amountPaid: paidNum,
    payments,
  };

  await saveStudentRecord(updated);
  await syncLibraryPublicOccupancy(null, settings);
  await writeLibraryAuditLog('approve', `Approved ${updated.name} (${updated.regId}) on seat ${updated.seatNumber || 'Counter'}`, {
    planPrice: updated.planPrice,
    amountPaid: updated.amountPaid,
  });
  return enrichStudent(updated, settings);
}

export async function renewStudentSubscription(
  studentId,
  { planId, customFee, amountPaid, paymentMode = 'QR / UPI', note = '' } = {}
) {
  const existing = await getStudentById(studentId);
  if (!existing) throw new Error('Student record not found');

  const settings = await getCurrentSettings();
  const plan = findPlan(settings, planId || existing.planId);
  const today = getTodayISO();
  const remaining = diffDaysISO(existing.expiryDate, today);

  // If subscription still has remaining days, extend cleanly from current expiryDate; otherwise start fresh from today
  const baseDate = remaining > 0 ? existing.expiryDate : today;
  const newExpiryDate = addDaysISO(baseDate, plan.durationDays);
  const effectivePrice =
    Number(customFee) > 0
      ? Number(customFee)
      : existing.planId === plan.id && Number(existing.planPrice) > 0
        ? Number(existing.planPrice)
        : plan.price;
  const paidNum =
    amountPaid !== undefined && amountPaid !== '' ? Number(amountPaid) : effectivePrice;

  const payments = Array.isArray(existing.payments) ? [...existing.payments] : [];
  if (paidNum > 0) {
    payments.push({
      date: today,
      amount: paidNum,
      mode: paymentMode,
      note: note || `${plan.name} renewal`,
    });
  }

  const updated = {
    ...existing,
    planId: plan.id,
    planName: plan.name,
    planPrice: effectivePrice,
    expiryDate: newExpiryDate,
    lifecycleStatus: 'active',
    paymentMode,
    amountPaid: paidNum,
    pendingRenewalUtr: '',
    pendingRenewalPlanId: '',
    pendingRenewalScreenshot: '',
    payments,
  };

  await saveStudentRecord(updated);
  if (isFirebaseConfigured() && firestoreReady && existing.regId) {
    try {
      const services = await getFirebaseServices();
      if (services) {
        const { db, firestoreModule } = services;
        const q = firestoreModule.query(
          firestoreModule.collection(db, 'library_renewals'),
          firestoreModule.where('regId', '==', existing.regId)
        );
        const snap = await firestoreModule.getDocs(q);
        await Promise.all(snap.docs.map((d) => firestoreModule.deleteDoc(d.ref)));
      }
    } catch {
      // Ignore cleanup errors on optional pending renewal dropbox docs
    }
  }
  await syncLibraryPublicOccupancy(null, settings);
  await writeLibraryAuditLog('renew', `Renewed ${updated.name} (${updated.regId}) — ₹${paidNum}`, {
    planId: plan.id,
    newExpiryDate,
  });
  return enrichStudent(updated, settings);
}

export async function markStudentAsLeft(studentId, note = '') {
  const existing = await getStudentById(studentId);
  if (!existing) throw new Error('Student record not found');

  const updated = {
    ...existing,
    previousSeat: existing.seatNumber || existing.previousSeat || '',
    seatNumber: '',
    leftDate: getTodayISO(),
    lifecycleStatus: 'left',
    notes: note ? `${existing.notes ? `${existing.notes} | ` : ''}${note}` : existing.notes,
  };

  await saveStudentRecord(updated);
  await syncLibraryPublicOccupancy(null, null);
  await writeLibraryAuditLog('left', `Marked ${updated.name} (${updated.regId}) as Left; vacated ${updated.previousSeat || 'none'}`);
  return updated;
}

export async function rejoinLibraryStudent(
  studentId,
  { seatNumber = '', planId, amountPaid, paymentMode = 'Cash / Counter' } = {}
) {
  const existing = await getStudentById(studentId);
  if (!existing) throw new Error('Student record not found');

  const settings = await getCurrentSettings();
  const plan = findPlan(settings, planId || existing.planId);
  const today = getTodayISO();
  const newExpiry = addDaysISO(today, plan.durationDays);
  const paidNum =
    amountPaid !== undefined && amountPaid !== '' ? Number(amountPaid) : plan.price;

  const payments = Array.isArray(existing.payments) ? [...existing.payments] : [];
  if (paidNum > 0) {
    payments.push({
      date: today,
      amount: paidNum,
      mode: paymentMode,
      note: `Rejoined (${plan.name})`,
    });
  }

  const updated = {
    ...existing,
    seatNumber: seatNumber || existing.previousSeat || '',
    planId: plan.id,
    planName: plan.name,
    planPrice: plan.price,
    startDate: today,
    expiryDate: newExpiry,
    leftDate: '',
    lifecycleStatus: 'active',
    paymentMode,
    amountPaid: paidNum,
    payments,
  };

  await saveStudentRecord(updated);
  await syncLibraryPublicOccupancy(null, settings);
  await writeLibraryAuditLog('rejoin', `Rejoined ${updated.name} (${updated.regId}) on seat ${updated.seatNumber || 'Counter'}`, {
    planPrice: updated.planPrice,
    amountPaid: updated.amountPaid,
  });
  return enrichStudent(updated, settings);
}

export async function updateStudentDetails(studentId, patch) {
  const existing = await getStudentById(studentId);
  if (!existing) throw new Error('Student record not found');

  const { adjustedCyclePaid, paymentsOverride, replaceAllPayments, ...restPatch } = patch;
  let nextPayments = Array.isArray(paymentsOverride)
    ? [...paymentsOverride]
    : Array.isArray(existing.payments)
      ? [...existing.payments]
      : [];
  let nextAmountPaid = existing.amountPaid;
  let nextMode = restPatch.paymentMode || existing.paymentMode;

  if (adjustedCyclePaid !== undefined && adjustedCyclePaid !== '') {
    const correctedAmt = Math.max(0, Number(adjustedCyclePaid) || 0);
    const modeRaw = String(nextMode || 'Cash / Counter').toLowerCase();
    nextMode =
      modeRaw.includes('cash') || modeRaw.includes('counter') || modeRaw.includes('desk')
        ? 'Cash / Counter'
        : 'QR / UPI';

    if (replaceAllPayments) {
      const existingDate =
        nextPayments[nextPayments.length - 1]?.date ||
        existing.startDate ||
        getTodayISO();
      nextPayments =
        correctedAmt > 0
          ? [
              {
                date: existingDate,
                amount: correctedAmt,
                mode: nextMode,
                note: 'Adjusted by Admin',
              },
            ]
          : [];
    } else if (nextPayments.length > 0) {
      if (correctedAmt === 0) {
        nextPayments.pop();
      } else {
        nextPayments[nextPayments.length - 1] = {
          ...nextPayments[nextPayments.length - 1],
          amount: correctedAmt,
          mode: nextMode,
          note: 'Adjusted by Admin',
        };
      }
    } else if (correctedAmt > 0) {
      nextPayments.push({
        date: getTodayISO(),
        amount: correctedAmt,
        mode: nextMode,
        note: 'Recorded by Admin',
      });
    }
    nextAmountPaid = correctedAmt;
  }

  const updated = {
    ...existing,
    ...restPatch,
    paymentMode: nextMode,
    payments: nextPayments,
    amountPaid: nextAmountPaid,
    planPrice:
      restPatch.planPrice !== undefined && Number(restPatch.planPrice) > 0
        ? Number(restPatch.planPrice)
        : existing.planPrice,
    phone:
      restPatch.phone !== undefined
        ? String(restPatch.phone).replace(/\D/g, '').slice(-10)
        : existing.phone,
  };

  await saveStudentRecord(updated);
  await syncLibraryPublicOccupancy(null, null);
  await writeLibraryAuditLog('edit', `Updated record for ${updated.name} (${updated.regId})`);
  return updated;
}

export async function removeStudentRecord(studentId) {
  const existing = await getStudentById(studentId);
  const blobUrlsToDelete = existing
    ? [
        existing.studentPhoto,
        existing.aadhaarFrontPhoto,
        existing.aadhaarBackPhoto,
        existing.paymentScreenshot,
        existing.pendingRenewalScreenshot,
      ].filter(isRemoteBlobUrl)
    : [];

  if (!isFirebaseConfigured() || !firestoreReady) {
    const filtered = readLocalStudents().filter((s) => s.id !== studentId);
    writeLocalStudents(filtered);
  } else {
    const services = await getFirebaseServices();
    const { db, firestoreModule } = services;
    await firestoreModule.deleteDoc(firestoreModule.doc(db, 'library_students', studentId));
    await syncLibraryPublicOccupancy(null, null);
    if (existing) {
      await writeLibraryAuditLog('delete', `Deleted record for ${existing.name} (${existing.regId})`);
    }
  }

  if (blobUrlsToDelete.length > 0) {
    const token = await getLibraryAdminToken();
    await deleteRemoteBlobUrls(blobUrlsToDelete, token);
  }
}

export async function recordReminderSent(studentId, channel = 'whatsapp') {
  const existing = await getStudentById(studentId);
  if (!existing) return null;

  const updated = {
    ...existing,
    lastReminderDate: getTodayISO(),
    lastReminderChannel: channel,
    reminderCount: (Number(existing.reminderCount) || 0) + 1,
  };

  await saveStudentRecord(updated);
  return updated;
}

export async function updateLibrarySettings(patch) {
  const current = await getCurrentSettings();
  const next = mergeSettings({ ...current, ...patch });

  if (!isFirebaseConfigured() || !firestoreReady) {
    writeLocalSettings(next);
    await writeLibraryAuditLog('settings', 'Updated Vidya Library settings');
    return next;
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const publicSettings = stripSecretsFromSettings(next);
  for (const secretKey of SECRET_SETTING_KEYS) {
    publicSettings[secretKey] = firestoreModule.deleteField();
  }
  const secretPayload = extractSecretsFromSettings(next);

  await Promise.all([
    firestoreModule.setDoc(
      firestoreModule.doc(db, 'library_config', 'settings'),
      publicSettings,
      { merge: true }
    ),
    firestoreModule.setDoc(
      firestoreModule.doc(db, 'library_config', 'secrets'),
      secretPayload,
      { merge: true }
    ),
  ]);
  await syncLibraryPublicOccupancy(null, next);
  await writeLibraryAuditLog('settings', 'Updated Vidya Library configuration & API secrets');
  return next;
}

export async function resetDemoData() {
  if (!isFirebaseConfigured() || !firestoreReady) {
    writeLocalStudents([]);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_INIT_KEY, '1');
    }
    return;
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const snap = await firestoreModule.getDocs(
    firestoreModule.collection(db, 'library_students')
  );
  await Promise.all(snap.docs.map((d) => firestoreModule.deleteDoc(d.ref)));
  await syncLibraryPublicOccupancy([], null);
  await writeLibraryAuditLog('reset', 'Cleared all library student records');
}

// ── Dynamic UPI QR & Reminder Helpers ─────────────────────────────────────────

export function buildDynamicUpiUri({
  upiId,
  payeeName = 'Vidya Library',
  amount,
  note = 'Vidya Library Fee',
}) {
  const cleanUpi = String(upiId || '').trim();
  const numAmount = Number(amount);
  if (!cleanUpi || !(numAmount > 0)) return '';
  const cleanName = String(payeeName || 'Vidya Library').trim() || 'Vidya Library';
  const cleanNote = String(note || 'Vidya Library Fee').trim().slice(0, 60);
  return `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
    cleanName
  )}&am=${numAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(cleanNote)}`;
}

export function buildDynamicQrImageUrl({ upiId, payeeName, amount, note }) {
  const upiUri = buildDynamicUpiUri({ upiId, payeeName, amount, note });
  if (!upiUri) return '';
  return `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(
    upiUri
  )}`;
}

export function resolveStudentQrImage(
  studentOrInfo,
  settings = DEFAULT_LIBRARY_SETTINGS,
  overrideAmount
) {
  const merged = mergeSettings(settings);
  const amount = Number(overrideAmount ?? studentOrInfo?.planPrice) || 0;
  const note = `${studentOrInfo?.regId || 'Library'} ${studentOrInfo?.name || ''}`.trim();

  if (merged.upiId && amount > 0) {
    const upiUri = buildDynamicUpiUri({
      upiId: merged.upiId,
      payeeName: merged.upiPayeeName,
      amount,
      note,
    });
    const qrUrl = buildDynamicQrImageUrl({
      upiId: merged.upiId,
      payeeName: merged.upiPayeeName,
      amount,
      note,
    });
    return {
      type: 'dynamic',
      qrUrl,
      upiUri,
      upiId: merged.upiId,
      payeeName: merged.upiPayeeName,
      amount,
    };
  }

  if (merged.qrCodeDataUrl) {
    return {
      type: 'static',
      qrUrl: merged.qrCodeDataUrl,
      upiUri: '',
      upiId: merged.upiId,
      payeeName: merged.upiPayeeName,
      amount,
    };
  }

  return {
    type: 'none',
    qrUrl: '',
    upiUri: '',
    upiId: merged.upiId,
    payeeName: merged.upiPayeeName,
    amount,
  };
}

export function buildRenewalPaymentLink(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const merged = mergeSettings(settings);
  const configuredBase = String(merged.renewalBaseUrl || '').trim().replace(/\/+$/, '');
  const fallbackBase =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/library-register`
      : 'https://www.vidyagroups.in/library-register';
  const baseUrl = configuredBase || fallbackBase;
  if (!student?.regId) return baseUrl;
  const params = new URLSearchParams();
  params.set('renew', String(student.regId));
  if (student.planId) params.set('plan', String(student.planId));
  if (Number(student.planPrice) > 0) params.set('amt', String(student.planPrice));
  if (student.seatNumber) params.set('seat', String(student.seatNumber));
  const firstName = String(student.name || '').trim().split(/\s+/)[0];
  if (firstName) params.set('name', firstName);
  return `${baseUrl}?${params.toString()}`;
}

export function buildReminderMessage(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const merged = mergeSettings(settings);
  const template = merged.reminderTemplate || DEFAULT_LIBRARY_SETTINGS.reminderTemplate;
  const expiryFormatted = student.formattedExpiryDate || formatDateDisplay(student.expiryDate);
  const paymentLink = buildRenewalPaymentLink(student, merged);

  return template
    .replaceAll('{name}', student.name || 'Student')
    .replaceAll('{plan}', student.planName || 'Library')
    .replaceAll('{seat}', student.seatNumber || 'Counter')
    .replaceAll('{expiryDate}', expiryFormatted)
    .replaceAll('{daysNote}', student.daysNote || '')
    .replaceAll('{amount}', String(student.planPrice || '1199'))
    .replaceAll('{paymentLink}', paymentLink);
}

export function formatWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function buildWhatsAppUrl(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const fullPhone = formatWhatsAppPhone(student.phone);
  const text = encodeURIComponent(buildReminderMessage(student, settings));
  return `https://wa.me/${fullPhone}?text=${text}`;
}

export async function sendSmartWhatsAppReminder(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const merged = mergeSettings(settings);
  const fullPhone = formatWhatsAppPhone(student.phone);
  if (!fullPhone || fullPhone.length < 10) {
    throw new Error('Student mobile number is missing or invalid.');
  }

  const message = buildReminderMessage(student, merged);
  const paymentLink = buildRenewalPaymentLink(student, merged);
  const expiryFormatted = student.formattedExpiryDate || formatDateDisplay(student.expiryDate);
  const qrInfo = resolveStudentQrImage(student, merged);
  const isTest = student.id === 'test';

  if (
    merged.whatsappAutoMode === 'meta_cloud_api' &&
    merged.whatsappPhoneNumberId &&
    merged.whatsappAccessToken
  ) {
    const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(
      merged.whatsappPhoneNumberId.trim()
    )}/messages`;

    const payload = merged.whatsappTemplateName?.trim()
      ? {
          messaging_product: 'whatsapp',
          to: fullPhone,
          type: 'template',
          template: {
            name: merged.whatsappTemplateName.trim(),
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: String(student.name || 'Student') },
                  { type: 'text', text: String(student.planName || 'Library') },
                  { type: 'text', text: String(student.seatNumber || 'Counter') },
                  { type: 'text', text: String(expiryFormatted) },
                  { type: 'text', text: String(student.planPrice || '1199') },
                  { type: 'text', text: String(paymentLink) },
                ],
              },
            ],
          },
        }
      : qrInfo.type === 'dynamic' && qrInfo.qrUrl
        ? {
            messaging_product: 'whatsapp',
            to: fullPhone,
            type: 'image',
            image: { link: qrInfo.qrUrl, caption: message },
          }
        : {
            messaging_product: 'whatsapp',
            to: fullPhone,
            type: 'text',
            text: { preview_url: true, body: message },
          };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${merged.whatsappAccessToken.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Meta WhatsApp API error (${res.status}): ${errText}`);
    }

    if (!isTest) {
      await recordReminderSent(student.id, 'whatsapp-api');
    }
    return { mode: 'api', ok: true };
  }

  if (merged.whatsappAutoMode === 'webhook_api' && merged.whatsappWebhookUrl) {
    const headers = { 'Content-Type': 'application/json' };
    if (merged.whatsappAccessToken?.trim()) {
      headers.Authorization = `Bearer ${merged.whatsappAccessToken.trim()}`;
    }

    const res = await fetch(merged.whatsappWebhookUrl.trim(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        accountName: merged.whatsappAccountName || 'Vidya Library',
        to: fullPhone,
        name: student.name || 'Student',
        regId: student.regId || '',
        seat: student.seatNumber || 'Counter',
        plan: student.planName || 'Library',
        amount: student.planPrice || 1199,
        expiryDate: expiryFormatted,
        paymentLink,
        qrImageUrl: qrInfo.qrUrl,
        upiUri: qrInfo.upiUri,
        message,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Webhook API error (${res.status}): ${errText}`);
    }

    if (!isTest) {
      await recordReminderSent(student.id, 'whatsapp-webhook');
    }
    return { mode: 'webhook', ok: true };
  }

  if (typeof window !== 'undefined') {
    window.open(buildWhatsAppUrl(student, merged), '_blank', 'noopener,noreferrer');
  }
  if (!isTest) {
    await recordReminderSent(student.id, 'whatsapp');
  }
  return { mode: 'link', ok: true };
}

export function buildEmailMailtoUrl(student, settings = DEFAULT_LIBRARY_SETTINGS) {
  const subject = encodeURIComponent(
    `Vidya Library Membership Reminder (${student.regId || 'Renewal'})`
  );
  const body = encodeURIComponent(buildReminderMessage(student, settings));
  return `mailto:${student.email || ''}?subject=${subject}&body=${body}`;
}

export function exportStudentsToCSV(students) {
  if (typeof window === 'undefined') return;
  const headers = [
    'Reg ID',
    'Name',
    'Phone',
    'Email',
    'Course',
    'Shift',
    'Plan',
    'Fee (INR)',
    'Seat',
    'Start Date',
    'Expiry Date',
    'Status',
    'Days Note',
    'Total Paid (INR)',
    'UTR / Ref',
    'Locker',
    'Student Photo',
    'Aadhaar KYC',
  ];

  const escapeCSV = (val) => {
    const rawStr = String(val ?? '');
    const safeStr = /^[=+\-@\t\r]/.test(rawStr) ? `'${rawStr}` : rawStr;
    if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
      return `"${safeStr.replaceAll('"', '""')}"`;
    }
    return safeStr;
  };

  const rows = students.map((s) => [
    s.regId,
    s.name,
    s.phone,
    s.email,
    s.course,
    s.shift,
    s.planName,
    s.planPrice,
    s.seatNumber || s.previousSeat || 'Unassigned',
    s.startDate,
    s.expiryDate,
    s.computedStatus,
    s.daysNote,
    s.totalPaid,
    s.utr || '',
    s.lockerRequired ? 'Locker ✓ (+₹100)' : 'No',
    s.studentPhoto ? 'Uploaded' : 'Missing',
    s.aadhaarFrontPhoto && s.aadhaarBackPhoto
      ? 'Front + Back'
      : s.aadhaarFrontPhoto || s.aadhaarBackPhoto
        ? 'Partial'
        : 'Pending',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCSV).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vidya-library-students-${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ── Multi-Device Admin Session Enforcement (Max 3 Devices) ────────────────────

export const MAX_ADMIN_DEVICES = 3;
const SESSION_ID_STORAGE_KEY = 'vidya_admin_session_id_v1';
const FORCED_LOGOUT_REASON_KEY = 'vidya_admin_forced_logout_reason_v1';
let pendingSessionRegistration = null;

export function getStoredAdminSessionId() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(SESSION_ID_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function setStoredAdminSessionId(sessionId) {
  if (typeof window === 'undefined') return;
  try {
    if (sessionId) {
      window.localStorage.setItem(SESSION_ID_STORAGE_KEY, sessionId);
    } else {
      window.localStorage.removeItem(SESSION_ID_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/private errors
  }
}

export function setForcedLogoutReason(msg) {
  if (typeof window === 'undefined') return;
  try {
    if (msg) {
      window.sessionStorage.setItem(FORCED_LOGOUT_REASON_KEY, msg);
    } else {
      window.sessionStorage.removeItem(FORCED_LOGOUT_REASON_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function consumeForcedLogoutReason() {
  if (typeof window === 'undefined') return '';
  try {
    const val = window.sessionStorage.getItem(FORCED_LOGOUT_REASON_KEY) || '';
    if (val) {
      window.sessionStorage.removeItem(FORCED_LOGOUT_REASON_KEY);
    }
    return val;
  } catch {
    return '';
  }
}

function getCurrentDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Unknown Device';
  const ua = navigator.userAgent || '';
  let os = 'Desktop';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone/i.test(ua)) os = 'iPhone';
  else if (/ipad/i.test(ua)) os = 'iPad';
  else if (/windows/i.test(ua)) os = 'Windows PC';
  else if (/macintosh|mac os/i.test(ua)) os = 'Mac';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = 'Safari';

  return `${os} (${browser})`;
}

async function writeDirectSessionAuditLog(services, action, summary, meta = {}) {
  try {
    const { db, firestoreModule } = services;
    const nowISO = new Date().toISOString();
    const entry = {
      id: generateId(),
      action,
      summary,
      meta,
      adminEmail: ALLOWED_ADMIN_EMAIL,
      dateKey: getISTDateKey(nowISO),
      createdAt: nowISO,
    };
    await firestoreModule.setDoc(
      firestoreModule.doc(db, 'library_audit_logs', entry.id),
      entry
    );
  } catch {
    // Never fail login/session operations due to optional audit write
  }
}

export async function registerAdminDeviceSession({ isFreshLogin = false } = {}) {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    return { sessionId: '', evictedCount: 0 };
  }
  if (pendingSessionRegistration && !isFreshLogin) {
    return pendingSessionRegistration;
  }

  const run = (async () => {
    const services = await getFirebaseServices();
    if (!services) return { sessionId: '', evictedCount: 0 };
    const { db, auth, firestoreModule } = services;
    const userEmail = String(auth?.currentUser?.email || '').toLowerCase();
    if (userEmail !== ALLOWED_ADMIN_EMAIL) {
      return { sessionId: '', evictedCount: 0 };
    }

    const nowISO = new Date().toISOString();
    const deviceLabel = getCurrentDeviceLabel();
    const existingStoredId = getStoredAdminSessionId();

    try {
      if (!isFreshLogin && existingStoredId) {
        const existingRef = firestoreModule.doc(db, 'admin_sessions', existingStoredId);
        const existingSnap = await firestoreModule.getDoc(existingRef);
        if (existingSnap.exists() && existingSnap.data()?.status === 'active') {
          await firestoreModule.setDoc(
            existingRef,
            { lastSeenAt: nowISO, deviceLabel },
            { merge: true }
          );
          return { sessionId: existingStoredId, evictedCount: 0 };
        }
      }

      const sessionId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `sess-${crypto.randomUUID()}`
          : `sess-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      setStoredAdminSessionId(sessionId);

      const sessionPayload = {
        sessionId,
        adminEmail: ALLOWED_ADMIN_EMAIL,
        deviceLabel,
        userAgent: String(navigator.userAgent || '').slice(0, 220),
        loginAt: nowISO,
        lastSeenAt: nowISO,
        status: 'active',
        revokedReason: '',
        revokedAt: '',
        revokedByDevice: '',
      };

      await firestoreModule.setDoc(
        firestoreModule.doc(db, 'admin_sessions', sessionId),
        sessionPayload
      );

      await writeDirectSessionAuditLog(
        services,
        'login',
        `Admin logged in from ${deviceLabel}`,
        { sessionId, deviceLabel }
      );

      const activeQuery = firestoreModule.query(
        firestoreModule.collection(db, 'admin_sessions'),
        firestoreModule.where('status', '==', 'active')
      );
      const activeSnap = await firestoreModule.getDocs(activeQuery);
      const sorted = activeSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const cmp = String(b.loginAt || '').localeCompare(String(a.loginAt || ''));
          if (cmp !== 0) return cmp;
          if (a.id === sessionId) return -1;
          if (b.id === sessionId) return 1;
          return 0;
        });

      const toEvict = sorted.slice(MAX_ADMIN_DEVICES);
      for (const oldSess of toEvict) {
        if (oldSess.id === sessionId) continue;
        await firestoreModule.setDoc(
          firestoreModule.doc(db, 'admin_sessions', oldSess.id),
          {
            status: 'revoked',
            revokedReason: 'limit_exceeded',
            revokedAt: nowISO,
            revokedByDevice: deviceLabel,
          },
          { merge: true }
        );
        await writeDirectSessionAuditLog(
          services,
          'device_evicted',
          `Security Alert: >${MAX_ADMIN_DEVICES} logins detected (${deviceLabel}). Auto-logged out oldest device: ${oldSess.deviceLabel || 'Unknown'} (logged in ${formatAuditDateTimeIST(oldSess.loginAt)})`,
          {
            evictedSessionId: oldSess.id,
            newDeviceLabel: deviceLabel,
          }
        );
      }

      return { sessionId, evictedCount: toEvict.length };
    } catch {
      // Do not block admin login if Firestore rules for admin_sessions aren't published yet
      return { sessionId: existingStoredId || '', evictedCount: 0, rulesPending: true };
    }
  })();

  pendingSessionRegistration = run;
  try {
    return await run;
  } finally {
    if (pendingSessionRegistration === run) {
      pendingSessionRegistration = null;
    }
  }
}

export function subscribeAdminSessions(listener, { onForcedLogout } = {}) {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    queueMicrotask(() =>
      listener({
        activeSessions: [],
        currentSessionId: '',
        maxDevices: MAX_ADMIN_DEVICES,
        rulesPending: false,
      })
    );
    return () => {};
  }

  let active = true;
  let unsub = null;
  let heartbeatTimer = null;
  let handlingForcedLogout = false;

  getFirebaseServices()
    .then((services) => {
      if (!active || !services) return;
      const { db, firestoreModule } = services;
      const q = firestoreModule.query(
        firestoreModule.collection(db, 'admin_sessions'),
        firestoreModule.orderBy('loginAt', 'desc')
      );

      unsub = firestoreModule.onSnapshot(
        q,
        async (snap) => {
          if (!active) return;
          const allDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const currentSessionId = getStoredAdminSessionId();
          const currentDoc = currentSessionId
            ? allDocs.find((d) => d.id === currentSessionId)
            : null;

          if (currentDoc && currentDoc.status === 'revoked' && !handlingForcedLogout) {
            handlingForcedLogout = true;
            const byDevice = currentDoc.revokedByDevice || 'another device';
            const reasonMsg =
              currentDoc.revokedReason === 'manual_revoke'
                ? `Security Notice: Your session was remotely logged out by ${byDevice}.`
                : `Security Alert: More than ${MAX_ADMIN_DEVICES} devices logged in simultaneously (${byDevice}). This oldest session was automatically logged out. If you do not recognize ${byDevice}, change your admin password immediately.`;
            setForcedLogoutReason(reasonMsg);
            setStoredAdminSessionId('');
            try {
              await signOutLibraryAdmin({ skipSessionDelete: true });
            } catch {
              // ignore signOut failure
            }
            if (typeof onForcedLogout === 'function') {
              onForcedLogout(reasonMsg);
            }
            return;
          }

          const activeSessions = allDocs.filter((d) => d.status === 'active');
          listener({
            activeSessions,
            currentSessionId,
            maxDevices: MAX_ADMIN_DEVICES,
            rulesPending: false,
          });
        },
        () => {
          if (!active) return;
          listener({
            activeSessions: [],
            currentSessionId: getStoredAdminSessionId(),
            maxDevices: MAX_ADMIN_DEVICES,
            rulesPending: true,
          });
        }
      );

      heartbeatTimer = setInterval(async () => {
        const sid = getStoredAdminSessionId();
        if (!sid || !active) return;
        try {
          await firestoreModule.setDoc(
            firestoreModule.doc(db, 'admin_sessions', sid),
            { lastSeenAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {
          // ignore heartbeat errors
        }
      }, 5 * 60 * 1000);
    })
    .catch(() => {
      if (active) {
        listener({
          activeSessions: [],
          currentSessionId: '',
          maxDevices: MAX_ADMIN_DEVICES,
          rulesPending: false,
        });
      }
    });

  return () => {
    active = false;
    if (unsub) unsub();
    if (heartbeatTimer) clearInterval(heartbeatTimer);
  };
}

export async function revokeAdminSession(sessionId) {
  if (!sessionId || !isFirebaseConfigured()) return;
  const services = await getFirebaseServices();
  if (!services) return;
  const { db, firestoreModule } = services;
  const nowISO = new Date().toISOString();
  const byDevice = getCurrentDeviceLabel();
  const targetRef = firestoreModule.doc(db, 'admin_sessions', sessionId);
  const snap = await firestoreModule.getDoc(targetRef);
  const targetLabel = snap.exists() ? snap.data()?.deviceLabel || sessionId : sessionId;

  await firestoreModule.setDoc(
    targetRef,
    {
      status: 'revoked',
      revokedReason: 'manual_revoke',
      revokedAt: nowISO,
      revokedByDevice: byDevice,
    },
    { merge: true }
  );

  await writeDirectSessionAuditLog(
    services,
    'device_revoked',
    `Remotely logged out device: ${targetLabel} (by ${byDevice})`,
    { sessionId, targetLabel }
  );
}

export async function revokeAllOtherAdminSessions() {
  if (!isFirebaseConfigured()) return 0;
  const services = await getFirebaseServices();
  if (!services) return 0;
  const { db, firestoreModule } = services;
  const currentId = getStoredAdminSessionId();
  const nowISO = new Date().toISOString();
  const byDevice = getCurrentDeviceLabel();

  const activeQuery = firestoreModule.query(
    firestoreModule.collection(db, 'admin_sessions'),
    firestoreModule.where('status', '==', 'active')
  );
  const snap = await firestoreModule.getDocs(activeQuery);
  const others = snap.docs.filter((d) => d.id !== currentId);
  await Promise.all(
    others.map((d) =>
      firestoreModule.setDoc(
        d.ref,
        {
          status: 'revoked',
          revokedReason: 'manual_revoke',
          revokedAt: nowISO,
          revokedByDevice: byDevice,
        },
        { merge: true }
      )
    )
  );
  if (others.length > 0) {
    await writeDirectSessionAuditLog(
      services,
      'devices_revoked_all',
      `Remotely logged out ${others.length} other device(s) from ${byDevice}`,
      { count: others.length }
    );
  }
  return others.length;
}

// ── Firebase Auth Helpers (for Admin Dashboard) ───────────────────────────────

export async function signInLibraryAdmin(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail !== ALLOWED_ADMIN_EMAIL) {
    throw new Error('Invalid admin email or password.');
  }

  const services = await getFirebaseServices();
  if (!services) {
    throw new Error('Firebase authentication service is unavailable right now.');
  }

  setForcedLogoutReason('');
  const { auth, authModule } = services;
  try {
    const cred = await authModule.signInWithEmailAndPassword(auth, cleanEmail, password);
    if (String(cred.user?.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
      await authModule.signOut(auth);
      throw new Error('Access denied.');
    }
    await registerAdminDeviceSession({ isFreshLogin: true });
    return cred;
  } catch (err) {
    const code = String(err?.code || '');
    if (code === 'auth/too-many-requests') {
      throw new Error(
        'Too many failed attempts. Access is temporarily locked by Firebase Security — please wait a few minutes or use Forgot Password.',
        { cause: err }
      );
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      throw new Error('Invalid admin email or password.', { cause: err });
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Network error. Please check your internet connection and retry.', {
        cause: err,
      });
    }
    throw err;
  }
}

export async function signOutLibraryAdmin({ skipSessionDelete = false } = {}) {
  if (!isFirebaseConfigured()) return;
  const services = await getFirebaseServices();
  if (!services) return;
  const sid = getStoredAdminSessionId();
  if (!skipSessionDelete && sid) {
    try {
      await services.firestoreModule.deleteDoc(
        services.firestoreModule.doc(services.db, 'admin_sessions', sid)
      );
    } catch {
      // Ignore cleanup error if already revoked/offline
    }
  }
  setStoredAdminSessionId('');
  await services.authModule.signOut(services.auth);
}

export async function sendLibraryAdminPasswordReset(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail !== ALLOWED_ADMIN_EMAIL) {
    throw new Error('Please enter the registered Vidya Library admin email first.');
  }
  const services = await getFirebaseServices();
  if (!services) {
    throw new Error('Firebase authentication service is unavailable right now.');
  }
  await services.authModule.sendPasswordResetEmail(services.auth, ALLOWED_ADMIN_EMAIL);
}

export async function changeLibraryAdminPassword(newPassword) {
  const pw = String(newPassword || '');
  if (pw.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }
  const services = await getFirebaseServices();
  const currentUser = services?.auth?.currentUser;
  if (!currentUser || String(currentUser.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
    throw new Error('Admin session expired. Please sign in again.');
  }
  try {
    await services.authModule.updatePassword(currentUser, pw);
  } catch (err) {
    if (String(err?.code || '') === 'auth/requires-recent-login') {
      throw new Error(
        'For security, please Logout and Sign In again before changing your password.',
        { cause: err }
      );
    }
    throw err;
  }
}

export async function getLibraryAdminToken() {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) return '';
  try {
    const services = await getFirebaseServices();
    const user = services?.auth?.currentUser;
    if (!user || String(user.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
      return '';
    }
    return await user.getIdToken();
  } catch {
    return '';
  }
}

export function subscribeLibraryAuth(callback) {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    queueMicrotask(() => callback(null));
    return () => {};
  }

  let active = true;
  let unsub = null;

  getFirebaseServices()
    .then((services) => {
      if (!active || !services) return;
      unsub = services.authModule.onAuthStateChanged(services.auth, async (user) => {
        if (!active) return;
        if (user && String(user.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
          try {
            await services.authModule.signOut(services.auth);
          } catch {
            // ignore signOut failure
          }
          if (active) callback(null);
          return;
        }
        callback(user || null);
      });
    })
    .catch(() => {
      if (active) callback(null);
    });

  return () => {
    active = false;
    if (unsub) unsub();
  };
}
