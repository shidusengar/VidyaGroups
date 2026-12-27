import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { deleteRemoteBlobUrls, isRemoteBlobUrl } from '../utils/imageUpload';
import {
  ALLOWED_ADMIN_EMAIL,
  addDaysISO,
  buildDynamicQrImageUrl,
  buildDynamicUpiUri,
  diffDaysISO,
  formatDateDisplay,
  formatWhatsAppPhone,
  getISTDateKey,
  getLibraryAdminToken,
  getTodayISO,
} from './libraryStore';

const STORAGE_RESIDENTS_KEY = 'vidya_hms_residents_v1';
const STORAGE_ROOMS_KEY = 'vidya_hms_rooms_v1';
const STORAGE_TICKETS_KEY = 'vidya_hms_tickets_v1';
const STORAGE_GATEPASSES_KEY = 'vidya_hms_gatepasses_v1';
const STORAGE_EXPENSES_KEY = 'vidya_hms_expenses_v1';
const STORAGE_SETTINGS_KEY = 'vidya_hms_settings_v1';
const STORAGE_AUDIT_KEY = 'vidya_hms_audit_v1';
const STORAGE_INIT_KEY = 'vidya_hms_initialized_v1';
const LOCAL_EVENT_NAME = 'vidya-hms-change';

const SECRET_SETTING_KEYS = [
  'whatsappPhoneNumberId',
  'whatsappAccessToken',
  'whatsappTemplateName',
  'whatsappWebhookUrl',
];

export const ROOM_TYPES = {
  single: { id: 'single', label: 'Single Room', beds: 1, defaultRent: 8500 },
  double: { id: 'double', label: 'Double Sharing', beds: 2, defaultRent: 8000 },
  triple: { id: 'triple', label: 'Triple Sharing', beds: 3, defaultRent: 7000 },
};

export const COOLING_OPTIONS = {
  none: { id: 'none', label: 'Standard (Included)', defaultAddon: 0 },
  cooler: { id: 'cooler', label: 'Cooler (No Extra Charge)', defaultAddon: 0 },
  ac: { id: 'ac', label: 'AC (No Extra Charge)', defaultAddon: 0 },
};

export const HOSTEL_TICKET_CATEGORIES = [
  'WiFi',
  'Plumbing',
  'Electrical',
  'AC / Cooler',
  'Cleaning',
  'Mess / Food',
  'Security',
  'Other',
];

export const HOSTEL_EXPENSE_CATEGORIES = [
  'Mess / Groceries',
  'Electricity Bill',
  'Water / RO Maintenance',
  'Staff / Warden Salary',
  'WiFi / Internet',
  'Repairs & Maintenance',
  'Cleaning Supplies',
  'Other',
];

export const DEFAULT_HOSTEL_SETTINGS = {
  settingsVersion: 2,
  hostelName: 'Vidya Boys Hostel',
  address: 'Om Vihar Colony, Near ABES College, Ghaziabad (201009)',
  wardenPhone: '919999993069',
  whatsappNumber: '919999993069',
  whatsappAccountName: 'Vidya Boys Hostel',
  whatsappAutoMode: 'manual_link',
  whatsappPhoneNumberId: '',
  whatsappAccessToken: '',
  whatsappTemplateName: '',
  whatsappWebhookUrl: '',
  upiId: '9999893075@ptyes',
  upiPayeeName: 'Vidya Boys Hostel',
  qrCodeDataUrl: '',
  enableQrPaymentStep: true,
  renewalBaseUrl: 'https://www.vidyagroups.in/hostel-register',
  roomRates: {
    single: 8500,
    double: 8000,
    triple: 7000,
  },
  coolingRates: {
    none: 0,
    cooler: 0,
    ac: 0,
  },
  messIncludedDefault: true,
  roomOnlyDiscount: 0,
  defaultSecurityDeposit: 4000,
  electricityUnitRate: 10,
  rentDurationDays: 30,
  reminderDaysBefore: 3,
  escalateGuardianAfterDays: 3,
  autoDispatchOnOpen: false,
  reminderTemplate: [
    '*Vidya Boys Hostel — Monthly Rent Reminder*',
    '',
    'Hello *{name}*,',
    'Gentle reminder regarding your hostel stay & monthly dues:',
    '',
    '• *Room / Bed:* {room} ({bed})',
    '• *Due Date:* {dueDate} ({daysNote})',
    '• *Monthly Rent:* ₹{rentAmount}',
    '• *Electricity Due:* ₹{electricityDue}',
    '• *Total Payable:* ₹{totalDue}',
    '',
    'Kindly clear *₹{totalDue}* on time to avoid late dues.',
    '',
    '*Pay Online & Upload UTR:*',
    '{paymentLink}',
    '',
    'Regards,',
    '*Warden — Vidya Boys Hostel*',
  ].join('\n'),
  guardianTemplate: [
    '*Vidya Boys Hostel — Guardian Fee Notice*',
    '',
    'Dear Guardian of *{name}*,',
    'This is an automated update from Vidya Boys Hostel regarding monthly hostel dues:',
    '',
    '• *Room / Bed:* {room} ({bed})',
    '• *Due Date:* {dueDate} ({daysNote})',
    '• *Total Pending:* ₹{totalDue}',
    '',
    'Kindly coordinate with your ward to settle the dues at the earliest:',
    '{paymentLink}',
    '',
    'Warden Helpline: +91 99999 93069',
    '*Vidya Boys Hostel, Ghaziabad*',
  ].join('\n'),
};

export const HOSTEL_BUILDINGS = ['PG 1', 'PG 2'];

export function normalizeFloorNumber(val, fallback = 1) {
  if (val === 0 || val === '0') return 0;
  const n = Number(val);
  if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  return fallback;
}

export function formatFloorLabel(floor) {
  const n = normalizeFloorNumber(floor, 0);
  if (n === 0) return 'Ground Floor';
  if (n === 1) return '1st Floor';
  if (n === 2) return '2nd Floor';
  if (n === 3) return '3rd Floor';
  if (n === 4) return '4th Floor';
  if (n === 5) return '5th Floor';
  return `Floor ${n}`;
}

export function sortHostelRooms(list = []) {
  return [...list].sort((a, b) => {
    const ba = String(a.building || 'PG 1');
    const bb = String(b.building || 'PG 1');
    const ia = HOSTEL_BUILDINGS.indexOf(ba);
    const ib = HOSTEL_BUILDINGS.indexOf(bb);
    if (ia !== ib) {
      if (ia !== -1 && ib !== -1) return ia - ib;
      return ba.localeCompare(bb, undefined, { numeric: true });
    }
    const fa = normalizeFloorNumber(a.floor, 0);
    const fb = normalizeFloorNumber(b.floor, 0);
    if (fa !== fb) return fa - fb;
    return String(a.roomNumber || '').localeCompare(String(b.roomNumber || ''), undefined, {
      numeric: true,
    });
  });
}

function isOutdatedStarterRoom(r) {
  const id = String(r?.id || '');
  return (
    (!r?.building && /^room-[123]0[1-6]$/.test(id)) ||
    /^pg2-f[1-4]-r[12]$/.test(id)
  );
}

function isLegacyStarterRoomsOnly(roomsList) {
  if (!Array.isArray(roomsList) || roomsList.length === 0) return false;
  const allOldDummy = roomsList.every(
    (r) => !r?.building && /^room-[123]0[1-6]$/.test(String(r?.id || ''))
  );
  const hasTempV1Flat = roomsList.some((r) => /^pg2-f[1-4]-r[12]$/.test(String(r?.id || '')));
  return allOldDummy || hasTempV1Flat;
}

export function buildRoomBedLabels(roomNumber, roomType = 'double') {
  const num = String(roomNumber || '101').trim();
  const count = ROOM_TYPES[roomType]?.beds || 2;
  const letters = ['A', 'B', 'C', 'D'];
  return Array.from({ length: count }, (_, i) => `${num}-${letters[i]}`);
}

function buildStarterRooms() {
  const rooms = [];

  const pushRoom = ({
    id,
    building,
    floor,
    roomNumber,
    displayLabel,
    unitLabel = '',
    roomType,
    hasBalcony = false,
    lastMeterReading = 1000,
    notes = '',
  }) => {
    rooms.push({
      id,
      building,
      floor,
      roomNumber,
      displayLabel,
      unitLabel,
      hasBalcony,
      roomType,
      coolingType: 'none',
      bedLabels: buildRoomBedLabels(roomNumber, roomType),
      status: 'available',
      lastMeterReading,
      notes,
    });
  };

  // ── PG 1 (13 Rooms · 24 Beds) ──────────────────────────────────────────────
  // 1st Floor: 101–104 (2-seater), 105 (1-seater)
  for (const num of [101, 102, 103, 104]) {
    pushRoom({
      id: `pg1-${num}`,
      building: 'PG 1',
      floor: 1,
      roomNumber: `PG1-${num}`,
      displayLabel: `Room ${num}`,
      roomType: 'double',
      lastMeterReading: 1000,
      notes: 'Attached washroom, study table, chair, WiFi, sharing washing machine',
    });
  }
  pushRoom({
    id: 'pg1-105',
    building: 'PG 1',
    floor: 1,
    roomNumber: 'PG1-105',
    displayLabel: 'Room 105',
    roomType: 'single',
    lastMeterReading: 1000,
    notes: 'Single room · Attached washroom, study table, chair, WiFi, sharing washing machine',
  });

  // 2nd Floor: 201–204 (2-seater), 205 (1-seater)
  for (const num of [201, 202, 203, 204]) {
    pushRoom({
      id: `pg1-${num}`,
      building: 'PG 1',
      floor: 2,
      roomNumber: `PG1-${num}`,
      displayLabel: `Room ${num}`,
      roomType: 'double',
      lastMeterReading: 1000,
      notes: 'Attached washroom, study table, chair, WiFi, sharing washing machine',
    });
  }
  pushRoom({
    id: 'pg1-205',
    building: 'PG 1',
    floor: 2,
    roomNumber: 'PG1-205',
    displayLabel: 'Room 205',
    roomType: 'single',
    lastMeterReading: 1000,
    notes: 'Single room · Attached washroom, study table, chair, WiFi, sharing washing machine',
  });

  // 3rd Floor: 301–303 (2-seater)
  for (const num of [301, 302, 303]) {
    pushRoom({
      id: `pg1-${num}`,
      building: 'PG 1',
      floor: 3,
      roomNumber: `PG1-${num}`,
      displayLabel: `Room ${num}`,
      roomType: 'double',
      lastMeterReading: 1000,
      notes: 'Attached washroom, study table, chair, WiFi, sharing washing machine',
    });
  }

  // ── PG 2 (18 Rooms · 36 Beds) ──────────────────────────────────────────────
  // Ground Floor: 101–104 (2-seater)
  for (const num of [101, 102, 103, 104]) {
    pushRoom({
      id: `pg2-${num}`,
      building: 'PG 2',
      floor: 0,
      roomNumber: `PG2-${num}`,
      displayLabel: `Room ${num}`,
      roomType: 'double',
      lastMeterReading: 1000,
      notes: 'Ground floor · Attached washroom, study table, chair, WiFi, sharing washing machine',
    });
  }

  // 1st to 4th Floor: 4 flats PER FLOOR (16 flats total × 2 rooms × 2 beds = 32 rooms / 64 beds)
  for (const fl of [1, 2, 3, 4]) {
    for (const flatNum of [1, 2, 3, 4]) {
      for (const rm of [1, 2]) {
        pushRoom({
          id: `pg2-${fl}f${flatNum}-r${rm}`,
          building: 'PG 2',
          floor: fl,
          roomNumber: `PG2-${fl}F${flatNum}-R${rm}`,
          displayLabel: `Flat ${flatNum} · Room ${rm}`,
          unitLabel: `Flat ${flatNum}`,
          roomType: 'double',
          lastMeterReading: 1000,
          notes: `2-room flat (Flat ${flatNum}) · Attached washroom, study table, chair, WiFi, sharing washing machine`,
        });
      }
    }
  }

  // 5th Floor: 6 Balcony rooms (2-seater each)
  for (const num of [501, 502, 503, 504, 505, 506]) {
    pushRoom({
      id: `pg2-${num}`,
      building: 'PG 2',
      floor: 5,
      roomNumber: `PG2-${num}`,
      displayLabel: `Room ${num}`,
      roomType: 'double',
      hasBalcony: true,
      lastMeterReading: 1000,
      notes: 'Balcony room · Attached washroom, study table, chair, WiFi, sharing washing machine',
    });
  }

  return sortHostelRooms(rooms);
}

export const DEFAULT_HOSTEL_ROOMS = buildStarterRooms();

function stripSecretsFromSettings(settings) {
  const clean = { ...settings };
  for (const key of SECRET_SETTING_KEYS) delete clean[key];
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

export function mergeHostelSettings(raw) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const needsV2RateMigration =
    Number(safe.settingsVersion || 1) < 2 &&
    Number(safe.roomRates?.single) === 8499 &&
    Number(safe.roomRates?.double) === 7999;

  const merged = {
    ...DEFAULT_HOSTEL_SETTINGS,
    ...safe,
    settingsVersion: needsV2RateMigration ? 2 : Number(safe.settingsVersion) || 2,
    roomRates: needsV2RateMigration
      ? { ...DEFAULT_HOSTEL_SETTINGS.roomRates }
      : {
          ...DEFAULT_HOSTEL_SETTINGS.roomRates,
          ...(safe.roomRates || {}),
          single: Number(safe.roomRates?.single) || DEFAULT_HOSTEL_SETTINGS.roomRates.single,
          double: Number(safe.roomRates?.double) || DEFAULT_HOSTEL_SETTINGS.roomRates.double,
          triple: Number(safe.roomRates?.triple) || DEFAULT_HOSTEL_SETTINGS.roomRates.triple,
        },
    coolingRates: needsV2RateMigration
      ? { none: 0, cooler: 0, ac: 0 }
      : {
          ...DEFAULT_HOSTEL_SETTINGS.coolingRates,
          ...(safe.coolingRates || {}),
          none: Number(safe.coolingRates?.none ?? 0),
          cooler: Number(safe.coolingRates?.cooler ?? DEFAULT_HOSTEL_SETTINGS.coolingRates.cooler),
          ac: Number(safe.coolingRates?.ac ?? DEFAULT_HOSTEL_SETTINGS.coolingRates.ac),
        },
    roomOnlyDiscount: needsV2RateMigration
      ? 0
      : Number(safe.roomOnlyDiscount ?? DEFAULT_HOSTEL_SETTINGS.roomOnlyDiscount),
    defaultSecurityDeposit: needsV2RateMigration
      ? DEFAULT_HOSTEL_SETTINGS.defaultSecurityDeposit
      : Number(safe.defaultSecurityDeposit ?? DEFAULT_HOSTEL_SETTINGS.defaultSecurityDeposit),
    electricityUnitRate: needsV2RateMigration
      ? DEFAULT_HOSTEL_SETTINGS.electricityUnitRate
      : Number(safe.electricityUnitRate ?? DEFAULT_HOSTEL_SETTINGS.electricityUnitRate),
    rentDurationDays: Number(safe.rentDurationDays) || 30,
    reminderDaysBefore:
      safe.reminderDaysBefore !== undefined && safe.reminderDaysBefore !== null
        ? Number(safe.reminderDaysBefore)
        : 3,
    escalateGuardianAfterDays:
      safe.escalateGuardianAfterDays !== undefined && safe.escalateGuardianAfterDays !== null
        ? Number(safe.escalateGuardianAfterDays)
        : 3,
    autoDispatchOnOpen: Boolean(safe.autoDispatchOnOpen),
    upiId: safe.upiId?.trim() ? safe.upiId.trim() : DEFAULT_HOSTEL_SETTINGS.upiId,
    upiPayeeName: safe.upiPayeeName?.trim()
      ? safe.upiPayeeName.trim()
      : DEFAULT_HOSTEL_SETTINGS.upiPayeeName,
    renewalBaseUrl: safe.renewalBaseUrl?.trim()
      ? safe.renewalBaseUrl.trim()
      : DEFAULT_HOSTEL_SETTINGS.renewalBaseUrl,
  };
  delete merged.adminPassword;
  return merged;
}

export function getRoomMonthlyBaseRent(
  settings = DEFAULT_HOSTEL_SETTINGS,
  roomType = 'double',
  coolingType = 'none',
  messIncluded = true
) {
  const merged = mergeHostelSettings(settings);
  const typeRate = Number(merged.roomRates?.[roomType] || merged.roomRates.double || 8000);
  const coolingAddon = Number(merged.coolingRates?.[coolingType] || 0);
  const messDeduction = messIncluded ? 0 : Number(merged.roomOnlyDiscount || 0);
  return Math.max(2000, typeRate + coolingAddon - messDeduction);
}

export function computeExpectedHostelPricing(resident, settings = DEFAULT_HOSTEL_SETTINGS) {
  const merged = mergeHostelSettings(settings);
  const roomType = ROOM_TYPES[resident?.roomType] ? resident.roomType : 'double';
  const coolingType = COOLING_OPTIONS[resident?.coolingType] ? resident.coolingType : 'none';
  const messIncluded = resident?.messIncluded !== false;
  const expectedMonthlyRent = getRoomMonthlyBaseRent(merged, roomType, coolingType, messIncluded);
  const expectedSecurityDeposit = Number(merged.defaultSecurityDeposit || 0);
  const expectedDueDate = resident?.joinDate
    ? addDaysISO(resident.joinDate, merged.rentDurationDays)
    : '';
  return {
    expectedMonthlyRent,
    expectedSecurityDeposit,
    expectedTotalAdmission: expectedMonthlyRent + expectedSecurityDeposit,
    expectedDueDate,
  };
}

export function resolveHostelQrImage(
  residentOrInfo,
  settings = DEFAULT_HOSTEL_SETTINGS,
  overrideAmount
) {
  const merged = mergeHostelSettings(settings);
  const amount = Number(overrideAmount ?? residentOrInfo?.totalPayableNow ?? residentOrInfo?.monthlyRent) || 0;
  const note = `${residentOrInfo?.regId || 'HOSTEL'} ${residentOrInfo?.name || ''}`.trim();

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

export function enrichHostelResident(
  resident,
  settings = DEFAULT_HOSTEL_SETTINGS,
  approvedGatePasses = []
) {
  const merged = mergeHostelSettings(settings);
  const today = getTodayISO();
  const expected = computeExpectedHostelPricing(resident, merged);
  const daysRemaining = diffDaysISO(resident.nextDueDate, today);

  const activeGatePass =
    approvedGatePasses.find(
      (gp) =>
        gp.status === 'approved' &&
        String(gp.regId || '').toLowerCase() === String(resident.regId || '').toLowerCase() &&
        gp.fromDate <= today &&
        gp.returnDate >= today
    ) || null;

  let computedStatus;
  if (resident.lifecycleStatus === 'left') {
    computedStatus = 'left';
  } else if (resident.lifecycleStatus === 'pending') {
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
    daysNote = resident.checkoutDate
      ? `Checked out ${formatDateDisplay(resident.checkoutDate)}`
      : 'Checked out';
  } else if (computedStatus === 'pending') {
    daysNote = 'Awaiting warden verification';
  } else if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    daysNote = `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`;
  } else if (daysRemaining === 0) {
    daysNote = 'Rent due today';
  } else if (daysRemaining === 1) {
    daysNote = '1 day left';
  } else {
    daysNote = `${daysRemaining} days left`;
  }

  const monthlyRent = Number(resident.monthlyRent ?? expected.expectedMonthlyRent);
  const securityDeposit = Number(resident.securityDeposit ?? 0);
  const electricityDue = Math.max(0, Number(resident.electricityDue) || 0);
  const totalPayableNow = monthlyRent + electricityDue;
  const totalPaid = Array.isArray(resident.payments)
    ? resident.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    : Number(resident.amountPaid) || 0;

  const isPending = resident.lifecycleStatus === 'pending';
  const rentMismatch = isPending && monthlyRent !== expected.expectedMonthlyRent;
  const depositMismatch = isPending && securityDeposit !== expected.expectedSecurityDeposit;
  const paidTampered =
    isPending &&
    ((Array.isArray(resident.payments) && resident.payments.length > 0) ||
      Number(resident.amountPaid) > 0);
  const isSecurityFlagged = rentMismatch || depositMismatch || paidTampered;

  const needsGuardianEscalation =
    resident.lifecycleStatus === 'active' &&
    daysRemaining <= -Math.abs(merged.escalateGuardianAfterDays || 3);

  return {
    ...resident,
    monthlyRent,
    securityDeposit,
    electricityDue,
    totalPayableNow,
    totalPaid,
    daysRemaining,
    computedStatus,
    daysNote,
    isOnLeave: Boolean(activeGatePass),
    activeGatePass,
    needsGuardianEscalation,
    isSecurityFlagged,
    expectedMonthlyRent: expected.expectedMonthlyRent,
    expectedSecurityDeposit: expected.expectedSecurityDeposit,
    remindedToday: resident.lastReminderDate === today,
    formattedJoinDate: formatDateDisplay(resident.joinDate),
    formattedDueDate: formatDateDisplay(resident.nextDueDate),
  };
}

export function computeHostelMetrics(
  enrichedResidents,
  rooms = DEFAULT_HOSTEL_ROOMS,
  tickets = [],
  gatePasses = [],
  expenses = [],
  settings = DEFAULT_HOSTEL_SETTINGS
) {
  const merged = mergeHostelSettings(settings);
  const currentMonth = getTodayISO().slice(0, 7);

  let activeResidentCount = 0;
  let expiringSoon = 0;
  let overdue = 0;
  let pending = 0;
  let left = 0;
  let onLeaveCount = 0;
  let monthlyCollection = 0;
  let monthlyUpiCollection = 0;
  let monthlyCashCollection = 0;
  let pendingElectricityDue = 0;
  let estimatedDueAmount = 0;
  let totalSecurityDepositsHeld = 0;
  const occupiedBedMap = {};

  for (const res of enrichedResidents) {
    if (res.lifecycleStatus !== 'left' && res.bedLabel) {
      occupiedBedMap[res.bedLabel] = res;
    }
    if (res.isOnLeave && res.lifecycleStatus === 'active') {
      onLeaveCount += 1;
    }

    if (res.computedStatus === 'active') {
      activeResidentCount += 1;
    } else if (res.computedStatus === 'expiring_soon') {
      expiringSoon += 1;
      estimatedDueAmount += res.totalPayableNow;
    } else if (res.computedStatus === 'overdue') {
      overdue += 1;
      estimatedDueAmount += res.totalPayableNow;
    } else if (res.computedStatus === 'pending') {
      pending += 1;
    } else if (res.computedStatus === 'left') {
      left += 1;
    }

    if (res.lifecycleStatus === 'active') {
      pendingElectricityDue += res.electricityDue;
      if (!res.depositRefunded) {
        totalSecurityDepositsHeld += res.securityDeposit;
      }
      if (res.computedStatus === 'active' && res.electricityDue > 0) {
        estimatedDueAmount += res.electricityDue;
      }
    }

    if (Array.isArray(res.payments)) {
      for (const p of res.payments) {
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

  let totalBeds = 0;
  const availableBedsByType = { single: 0, double: 0, triple: 0 };
  for (const room of rooms) {
    if (room.status === 'maintenance') continue;
    const labels = Array.isArray(room.bedLabels)
      ? room.bedLabels
      : buildRoomBedLabels(room.roomNumber, room.roomType);
    totalBeds += labels.length;
    for (const bed of labels) {
      if (!occupiedBedMap[bed] && availableBedsByType[room.roomType] !== undefined) {
        availableBedsByType[room.roomType] += 1;
      }
    }
  }

  const occupiedBedsCount = Object.keys(occupiedBedMap).length;
  const availableBedsCount = Math.max(0, totalBeds - occupiedBedsCount);
  const occupancyPercent = totalBeds > 0 ? Math.round((occupiedBedsCount / totalBeds) * 100) : 0;

  let monthlyExpensesTotal = 0;
  for (const exp of expenses) {
    if (typeof exp.date === 'string' && exp.date.startsWith(currentMonth)) {
      monthlyExpensesTotal += Number(exp.amount) || 0;
    }
  }

  const openTicketsCount = tickets.filter((t) => t.status !== 'resolved').length;
  const pendingGatePassesCount = gatePasses.filter((g) => g.status === 'pending').length;

  return {
    activeCount: activeResidentCount + expiringSoon + overdue,
    healthyActive: activeResidentCount,
    expiringSoon,
    overdue,
    pending,
    left,
    onLeaveCount,
    totalBeds,
    occupiedBedsCount,
    availableBedsCount,
    occupancyPercent,
    availableBedsByType,
    occupiedBedMap,
    monthlyCollection,
    monthlyUpiCollection,
    monthlyCashCollection,
    pendingElectricityDue,
    estimatedDueAmount,
    totalSecurityDepositsHeld,
    monthlyExpensesTotal,
    netMonthlyProfit: monthlyCollection - monthlyExpensesTotal,
    openTicketsCount,
    pendingGatePassesCount,
    reminderDaysBefore: merged.reminderDaysBefore,
  };
}

// ── Local Storage & Seed Helpers ──────────────────────────────────────────────

function generateId(prefix = 'hms') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateHostelRegId() {
  const year = getTodayISO().slice(0, 4);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `VH-${year}-${rand}`;
}

function readLocalList(key, fallback = []) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : fallback;
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalList(key, data) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME));
}

function readLocalSettings() {
  if (typeof window === 'undefined') return DEFAULT_HOSTEL_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_SETTINGS_KEY);
    return mergeHostelSettings(raw ? JSON.parse(raw) : DEFAULT_HOSTEL_SETTINGS);
  } catch {
    return DEFAULT_HOSTEL_SETTINGS;
  }
}

function writeLocalSettings(settings) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(mergeHostelSettings(settings)));
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME));
}

function ensureLocalInitialized() {
  if (typeof window === 'undefined' || isFirebaseConfigured()) return;
  try {
    if (!window.localStorage.getItem(STORAGE_INIT_KEY)) {
      window.localStorage.setItem(STORAGE_ROOMS_KEY, JSON.stringify(DEFAULT_HOSTEL_ROOMS));
      window.localStorage.setItem(STORAGE_RESIDENTS_KEY, JSON.stringify([]));
      window.localStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify([]));
      window.localStorage.setItem(STORAGE_GATEPASSES_KEY, JSON.stringify([]));
      window.localStorage.setItem(STORAGE_EXPENSES_KEY, JSON.stringify([]));
      window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(DEFAULT_HOSTEL_SETTINGS));
      window.localStorage.setItem(STORAGE_INIT_KEY, '1');
    } else {
      const existingRooms = readLocalList(STORAGE_ROOMS_KEY, []);
      const existingResidents = readLocalList(STORAGE_RESIDENTS_KEY, []);
      if (isLegacyStarterRoomsOnly(existingRooms) && existingResidents.length === 0) {
        window.localStorage.setItem(STORAGE_ROOMS_KEY, JSON.stringify(DEFAULT_HOSTEL_ROOMS));
      }
    }
  } catch {
    // ignore storage errors
  }
}

let firestoreHostelReady = false;

function buildPublicRoomsPayload(roomsList, occupiedSet, settings) {
  const merged = mergeHostelSettings(settings);
  const sortedRooms = sortHostelRooms(roomsList);
  return {
    occupiedBeds: Array.from(occupiedSet).sort(),
    rooms: sortedRooms.map((r) => ({
      id: r.id,
      building: String(r.building || 'PG 1'),
      floor: normalizeFloorNumber(r.floor, 1),
      roomNumber: String(r.roomNumber),
      displayLabel: String(r.displayLabel || `Room ${r.roomNumber}`),
      unitLabel: String(r.unitLabel || ''),
      hasBalcony: Boolean(r.hasBalcony),
      roomType: r.roomType || 'double',
      coolingType: r.coolingType || 'none',
      status: r.status || 'available',
      bedLabels: Array.isArray(r.bedLabels)
        ? r.bedLabels
        : buildRoomBedLabels(r.roomNumber, r.roomType),
    })),
    totalBeds: sortedRooms.reduce(
      (sum, r) =>
        r.status === 'maintenance'
          ? sum
          : sum + (Array.isArray(r.bedLabels) ? r.bedLabels.length : ROOM_TYPES[r.roomType]?.beds || 2),
      0
    ),
    updatedAt: new Date().toISOString(),
    defaultSecurityDeposit: merged.defaultSecurityDeposit,
  };
}

export async function syncHostelPublicOccupancy(
  residentsList = null,
  roomsList = null,
  settingsInput = null
) {
  if (!isFirebaseConfigured() || !firestoreHostelReady) return;
  try {
    const services = await getFirebaseServices();
    if (!services) return;
    const { db, auth, firestoreModule } = services;
    if (String(auth?.currentUser?.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) return;

    let resData = residentsList;
    if (!Array.isArray(resData)) {
      const snap = await firestoreModule.getDocs(firestoreModule.collection(db, 'hostel_residents'));
      resData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    let roomsData = roomsList;
    if (!Array.isArray(roomsData)) {
      const rSnap = await firestoreModule.getDocs(firestoreModule.collection(db, 'hostel_rooms'));
      roomsData = rSnap.docs.length
        ? rSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
        : DEFAULT_HOSTEL_ROOMS;
    }

    const occupiedSet = new Set(
      resData
        .filter((r) => r.lifecycleStatus !== 'left' && r.bedLabel)
        .map((r) => String(r.bedLabel))
    );
    const settings = settingsInput ? mergeHostelSettings(settingsInput) : await getCurrentHostelSettings();
    const payload = buildPublicRoomsPayload(roomsData, occupiedSet, settings);
    await firestoreModule.setDoc(
      firestoreModule.doc(db, 'hostel_public', 'occupancy'),
      payload,
      { merge: true }
    );
  } catch {
    // Public sync only runs when authenticated as admin
  }
}

export async function writeHostelAuditLog(action, summary, meta = {}) {
  const nowISO = new Date().toISOString();
  const entry = {
    id: generateId('haudit'),
    action: String(action || 'action'),
    summary: String(summary || ''),
    meta,
    adminEmail: ALLOWED_ADMIN_EMAIL,
    dateKey: getISTDateKey(nowISO),
    createdAt: nowISO,
  };

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const prev = readLocalList(STORAGE_AUDIT_KEY, []);
    writeLocalList(STORAGE_AUDIT_KEY, [entry, ...prev].slice(0, 2000));
    return entry;
  }

  try {
    const services = await getFirebaseServices();
    if (!services) return entry;
    const { db, auth, firestoreModule } = services;
    if (String(auth?.currentUser?.email || '').toLowerCase() !== ALLOWED_ADMIN_EMAIL) return entry;
    await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_audit_logs', entry.id), entry);
  } catch {
    // ignore non-critical audit error
  }
  return entry;
}

// ── Subscriptions (Zero-Trust Public vs Admin) ────────────────────────────────

export function subscribePublicHostelStore(listener) {
  if (typeof window === 'undefined') return () => {};

  const emitLocalPublic = () => {
    ensureLocalInitialized();
    const settings = readLocalSettings();
    const rooms = readLocalList(STORAGE_ROOMS_KEY, DEFAULT_HOSTEL_ROOMS);
    const residents = readLocalList(STORAGE_RESIDENTS_KEY, []);
    const occupiedSet = new Set(
      residents.filter((r) => r.lifecycleStatus !== 'left' && r.bedLabel).map((r) => r.bedLabel)
    );
    const occupiedBeds = {};
    for (const b of occupiedSet) occupiedBeds[b] = true;
    const payload = buildPublicRoomsPayload(rooms, occupiedSet, settings);
    listener({
      settings,
      rooms: payload.rooms,
      occupiedBeds,
      totalBeds: payload.totalBeds,
      availableBedsCount: Math.max(0, payload.totalBeds - occupiedSet.size),
      mode: 'local',
      loading: false,
    });
  };

  if (!isFirebaseConfigured()) {
    queueMicrotask(emitLocalPublic);
    const onLocal = () => emitLocalPublic();
    window.addEventListener(LOCAL_EVENT_NAME, onLocal);
    return () => window.removeEventListener(LOCAL_EVENT_NAME, onLocal);
  }

  let active = true;
  let unsubSettings = null;
  let unsubOccupancy = null;
  let latestSettings = DEFAULT_HOSTEL_SETTINGS;
  let latestOccupancy = buildPublicRoomsPayload(DEFAULT_HOSTEL_ROOMS, new Set(), DEFAULT_HOSTEL_SETTINGS);
  let loaded = false;

  const emitFirebasePublic = () => {
    if (!active) return;
    const merged = mergeHostelSettings(latestSettings);
    const occupiedBeds = {};
    for (const bed of latestOccupancy.occupiedBeds || []) {
      if (bed) occupiedBeds[bed] = true;
    }
    const occList = Array.isArray(latestOccupancy.occupiedBeds)
      ? latestOccupancy.occupiedBeds
      : [];
    const rawRooms =
      Array.isArray(latestOccupancy.rooms) && latestOccupancy.rooms.length > 0
        ? latestOccupancy.rooms
        : DEFAULT_HOSTEL_ROOMS;
    const rooms =
      isLegacyStarterRoomsOnly(rawRooms) && occList.length === 0
        ? DEFAULT_HOSTEL_ROOMS
        : sortHostelRooms(rawRooms);
    const totalBeds =
      rooms === DEFAULT_HOSTEL_ROOMS
        ? DEFAULT_HOSTEL_ROOMS.reduce(
            (sum, r) => sum + (Array.isArray(r.bedLabels) ? r.bedLabels.length : 2),
            0
          )
        : Number(latestOccupancy.totalBeds) ||
          rooms.reduce((sum, r) => sum + (Array.isArray(r.bedLabels) ? r.bedLabels.length : 2), 0);
    listener({
      settings: merged,
      rooms,
      occupiedBeds,
      totalBeds,
      availableBedsCount: Math.max(0, totalBeds - Object.keys(occupiedBeds).length),
      mode: 'firebase',
      loading: !loaded,
    });
  };

  queueMicrotask(emitFirebasePublic);

  getFirebaseServices()
    .then((services) => {
      if (!active || !services) return;
      const { db, firestoreModule } = services;
      const { doc, onSnapshot } = firestoreModule;

      unsubSettings = onSnapshot(
        doc(db, 'hostel_config', 'settings'),
        (snap) => {
          if (!active) return;
          firestoreHostelReady = true;
          loaded = true;
          latestSettings = snap.exists() ? mergeHostelSettings(snap.data()) : DEFAULT_HOSTEL_SETTINGS;
          emitFirebasePublic();
        },
        () => {
          if (active) emitLocalPublic();
        }
      );

      unsubOccupancy = onSnapshot(
        doc(db, 'hostel_public', 'occupancy'),
        (occSnap) => {
          if (!active) return;
          firestoreHostelReady = true;
          if (occSnap.exists()) {
            latestOccupancy = occSnap.data() || latestOccupancy;
          }
          emitFirebasePublic();
        },
        () => emitFirebasePublic()
      );
    })
    .catch(() => {
      if (active) emitLocalPublic();
    });

  return () => {
    active = false;
    if (unsubSettings) unsubSettings();
    if (unsubOccupancy) unsubOccupancy();
  };
}

export function subscribeHostelStore(listener) {
  if (typeof window === 'undefined') return () => {};

  const emitLocalSnapshot = () => {
    ensureLocalInitialized();
    const settings = readLocalSettings();
    const rooms = readLocalList(STORAGE_ROOMS_KEY, DEFAULT_HOSTEL_ROOMS);
    const residents = readLocalList(STORAGE_RESIDENTS_KEY, []);
    const tickets = readLocalList(STORAGE_TICKETS_KEY, []);
    const gatePasses = readLocalList(STORAGE_GATEPASSES_KEY, []);
    const expenses = readLocalList(STORAGE_EXPENSES_KEY, []);
    const auditLogs = readLocalList(STORAGE_AUDIT_KEY, []);
    const enriched = residents.map((r) => enrichHostelResident(r, settings, gatePasses));
    const metrics = computeHostelMetrics(enriched, rooms, tickets, gatePasses, expenses, settings);
    listener({
      residents: enriched,
      rooms,
      tickets,
      gatePasses,
      expenses,
      auditLogs,
      settings,
      metrics,
      mode: 'local',
      loading: false,
      error: '',
    });
  };

  if (!isFirebaseConfigured()) {
    queueMicrotask(emitLocalSnapshot);
    window.addEventListener(LOCAL_EVENT_NAME, emitLocalSnapshot);
    return () => window.removeEventListener(LOCAL_EVENT_NAME, emitLocalSnapshot);
  }

  let active = true;
  const unsubs = [];
  let latestResidents = [];
  let latestRooms = DEFAULT_HOSTEL_ROOMS;
  let latestRenewals = [];
  let latestTickets = [];
  let latestGatePasses = [];
  let latestExpenses = [];
  let latestAuditLogs = [];
  let latestPublicSettings = DEFAULT_HOSTEL_SETTINGS;
  let latestSecrets = {};
  let seededRooms = false;
  let lastOccKey = '';

  const mergeRenewalsIntoResidents = (list, renewals) => {
    const byReg = new Map();
    for (const ren of renewals) {
      if (ren.status === 'pending' && ren.regId && !byReg.has(ren.regId)) {
        byReg.set(ren.regId, ren);
      }
    }
    return list.map((res) => {
      const m = byReg.get(res.regId);
      if (!m) return res;
      return {
        ...res,
        pendingRenewalId: m.id,
        pendingRenewalUtr: m.utr || '',
        pendingRenewalAmount: Number(m.claimedAmount) || 0,
        pendingRenewalScreenshot: m.screenshot || '',
        pendingRenewalNotes: m.notes || '',
      };
    });
  };

  const emitAdmin = () => {
    if (!active) return;
    const combinedSettings = mergeHostelSettings({ ...latestPublicSettings, ...latestSecrets });
    const withRenewals = mergeRenewalsIntoResidents(latestResidents, latestRenewals);
    const enriched = withRenewals.map((r) =>
      enrichHostelResident(r, combinedSettings, latestGatePasses)
    );
    const metrics = computeHostelMetrics(
      enriched,
      latestRooms,
      latestTickets,
      latestGatePasses,
      latestExpenses,
      combinedSettings
    );
    listener({
      residents: enriched,
      rooms: latestRooms,
      tickets: latestTickets,
      gatePasses: latestGatePasses,
      expenses: latestExpenses,
      auditLogs: latestAuditLogs,
      settings: combinedSettings,
      metrics,
      mode: 'firebase',
      loading: false,
      error: '',
    });
  };

  getFirebaseServices()
    .then((services) => {
      if (!active || !services) return;
      const { db, firestoreModule } = services;
      const { collection, doc, onSnapshot, orderBy, query, limit, setDoc } = firestoreModule;

      const syncOccIfChanged = () => {
        const key = `${latestRooms.length}:${latestResidents
          .filter((r) => r.lifecycleStatus !== 'left' && r.bedLabel)
          .map((r) => r.bedLabel)
          .sort()
          .join(',')}`;
        if (key !== lastOccKey) {
          lastOccKey = key;
          syncHostelPublicOccupancy(latestResidents, latestRooms, latestPublicSettings);
        }
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hostel_residents'), orderBy('createdAt', 'desc')),
          (snap) => {
            if (!active) return;
            firestoreHostelReady = true;
            latestResidents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            syncOccIfChanged();
            emitAdmin();
          },
          () => {
            if (active) emitLocalSnapshot();
          }
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'hostel_rooms'),
          async (snap) => {
            if (!active) return;
            firestoreHostelReady = true;
            const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            const activeLegacyOccupied = latestResidents.some(
              (r) =>
                r.lifecycleStatus !== 'left' &&
                (/^(10|20|30)[1-6]-/.test(String(r.bedLabel || '')) ||
                  /^PG2-F[1-4]-R[12]-/.test(String(r.bedLabel || '')))
            );
            if (snap.empty && !seededRooms) {
              seededRooms = true;
              latestRooms = DEFAULT_HOSTEL_ROOMS;
              try {
                await Promise.all(
                  DEFAULT_HOSTEL_ROOMS.map((rm) => setDoc(doc(db, 'hostel_rooms', rm.id), rm))
                );
              } catch {
                // ignore seed error
              }
            } else if (isLegacyStarterRoomsOnly(docs) && !activeLegacyOccupied && !seededRooms) {
              seededRooms = true;
              latestRooms = DEFAULT_HOSTEL_ROOMS;
              try {
                const outdatedDocs = docs.filter(isOutdatedStarterRoom);
                await Promise.all(
                  outdatedDocs.map((oldRm) => firestoreModule.deleteDoc(doc(db, 'hostel_rooms', oldRm.id)))
                );
                await Promise.all(
                  DEFAULT_HOSTEL_ROOMS.map((rm) => setDoc(doc(db, 'hostel_rooms', rm.id), rm, { merge: true }))
                );
                await syncHostelPublicOccupancy(latestResidents, DEFAULT_HOSTEL_ROOMS, latestPublicSettings);
              } catch {
                // ignore migration error
              }
            } else if (!snap.empty) {
              latestRooms = sortHostelRooms(docs);
            }
            syncOccIfChanged();
            emitAdmin();
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(doc(db, 'hostel_config', 'settings'), (snap) => {
          if (!active) return;
          latestPublicSettings = snap.exists()
            ? mergeHostelSettings(snap.data())
            : DEFAULT_HOSTEL_SETTINGS;
          emitAdmin();
        })
      );

      unsubs.push(
        onSnapshot(doc(db, 'hostel_config', 'secrets'), (snap) => {
          if (!active) return;
          latestSecrets = snap.exists() ? extractSecretsFromSettings(snap.data()) : {};
          emitAdmin();
        })
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hostel_renewals'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            if (!active) return;
            latestRenewals = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            emitAdmin();
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hostel_tickets'), orderBy('createdAt', 'desc'), limit(150)),
          (snap) => {
            if (!active) return;
            latestTickets = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            emitAdmin();
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hostel_gatepasses'), orderBy('createdAt', 'desc'), limit(150)),
          (snap) => {
            if (!active) return;
            latestGatePasses = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            emitAdmin();
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hostel_expenses'), orderBy('date', 'desc'), limit(200)),
          (snap) => {
            if (!active) return;
            latestExpenses = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            emitAdmin();
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hostel_audit_logs'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            if (!active) return;
            latestAuditLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            emitAdmin();
          }
        )
      );
    })
    .catch(() => {
      if (active) emitLocalSnapshot();
    });

  return () => {
    active = false;
    unsubs.forEach((fn) => typeof fn === 'function' && fn());
  };
}

// ── Internal Data Access Helpers ──────────────────────────────────────────────

async function getCurrentHostelSettings() {
  if (!isFirebaseConfigured() || !firestoreHostelReady) return readLocalSettings();
  const services = await getFirebaseServices();
  if (!services) return DEFAULT_HOSTEL_SETTINGS;
  const { db, firestoreModule } = services;
  const snap = await firestoreModule.getDoc(firestoreModule.doc(db, 'hostel_config', 'settings'));
  return snap.exists() ? mergeHostelSettings(snap.data()) : DEFAULT_HOSTEL_SETTINGS;
}

async function getResidentById(residentId) {
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    return readLocalList(STORAGE_RESIDENTS_KEY, []).find((r) => r.id === residentId) || null;
  }
  const services = await getFirebaseServices();
  if (!services) return null;
  const { db, firestoreModule } = services;
  const snap = await firestoreModule.getDoc(firestoreModule.doc(db, 'hostel_residents', residentId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function saveResidentRecord(resident) {
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_RESIDENTS_KEY, []);
    const idx = list.findIndex((r) => r.id === resident.id);
    if (idx >= 0) list[idx] = resident;
    else list.unshift(resident);
    writeLocalList(STORAGE_RESIDENTS_KEY, list);
    return resident;
  }
  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const { id, ...payload } = resident;
  await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_residents', id), payload, {
    merge: true,
  });
  return resident;
}

// ── Public Write-Only Submissions ─────────────────────────────────────────────

function isSafeStoredImage(val) {
  if (typeof val !== 'string' || !val.trim()) return false;
  return (
    (val.length <= 1200 && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\/.+/.test(val)) ||
    (val.length <= 220000 && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(val))
  );
}

export async function submitHostelAdmission(formData) {
  const cleanName = String(formData.name || '').trim().slice(0, 120);
  const cleanPhone = String(formData.phone || '').replace(/\D/g, '').slice(-10);
  const cleanGuardianName = String(formData.guardianName || '').trim().slice(0, 120);
  const cleanGuardianPhone = String(formData.guardianPhone || '').replace(/\D/g, '').slice(-10);

  if (!cleanName) throw new Error('Student full name is required.');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit student mobile number.');
  }
  if (!cleanGuardianName) throw new Error('Father / Guardian name is required.');
  if (!/^[6-9]\d{9}$/.test(cleanGuardianPhone)) {
    throw new Error('Please enter a valid 10-digit Guardian mobile number.');
  }

  const missingDocs = [];
  if (!isSafeStoredImage(formData.studentPhoto)) missingDocs.push('Student Photo');
  if (!isSafeStoredImage(formData.aadhaarFrontPhoto)) missingDocs.push('Aadhaar Front');
  if (!isSafeStoredImage(formData.aadhaarBackPhoto)) missingDocs.push('Aadhaar Back');
  if (missingDocs.length > 0) {
    throw new Error(
      `Mandatory documents required: Please upload valid ${missingDocs.join(', ')} before submitting.`
    );
  }

  const settings = await getCurrentHostelSettings();
  let cleanRoomNumber = String(formData.roomNumber || '').trim();
  const cleanBedLabel = String(formData.bedLabel || '').trim();
  let roomType = ROOM_TYPES[formData.roomType] ? formData.roomType : 'double';

  // Enforce official room type when a specific room or bed is selected (prevents single-room price spoofing)
  const matchedRoom = DEFAULT_HOSTEL_ROOMS.find(
    (rm) =>
      (cleanRoomNumber && rm.roomNumber.toUpperCase() === cleanRoomNumber.toUpperCase()) ||
      (cleanBedLabel && Array.isArray(rm.bedLabels) && rm.bedLabels.includes(cleanBedLabel))
  );
  if (matchedRoom) {
    roomType = matchedRoom.roomType;
    cleanRoomNumber = matchedRoom.roomNumber;
  } else if (/^PG1-(105|205)(?:-[A-Z])?$/i.test(cleanRoomNumber || cleanBedLabel)) {
    roomType = 'single';
  }

  const coolingType = COOLING_OPTIONS[formData.coolingType] ? formData.coolingType : 'none';
  const messIncluded = formData.messIncluded !== false;
  const monthlyRent = getRoomMonthlyBaseRent(settings, roomType, coolingType, messIncluded);
  const securityDeposit = Number(settings.defaultSecurityDeposit || 0);
  const joinDate = formData.joinDate || getTodayISO();
  const nextDueDate = addDaysISO(joinDate, settings.rentDurationDays);
  const effectiveMode = formData.paymentMode || 'Will Pay at Hostel Reception';
  const claimedAmount =
    effectiveMode === 'Paid via QR / UPI' ? monthlyRent + securityDeposit : 0;

  const resident = {
    id: generateId('res'),
    regId: generateHostelRegId(),
    name: cleanName,
    phone: cleanPhone,
    email: String(formData.email || '').trim().slice(0, 120),
    college: String(formData.college || '').trim().slice(0, 120),
    guardianName: cleanGuardianName,
    guardianPhone: cleanGuardianPhone,
    address: String(formData.address || '').trim().slice(0, 300),
    roomType,
    coolingType,
    messIncluded,
    roomNumber: cleanRoomNumber,
    bedLabel: cleanBedLabel,
    monthlyRent,
    securityDeposit,
    depositRefunded: false,
    electricityDue: 0,
    electricityBills: [],
    joinDate,
    nextDueDate,
    lifecycleStatus: 'pending',
    paymentMode: effectiveMode,
    utr: String(formData.utr || '').trim().slice(0, 40),
    paymentScreenshot: String(formData.paymentScreenshot || ''),
    studentPhoto: String(formData.studentPhoto || ''),
    aadhaarFrontPhoto: String(formData.aadhaarFrontPhoto || ''),
    aadhaarBackPhoto: String(formData.aadhaarBackPhoto || ''),
    guardianIdPhoto: String(formData.guardianIdPhoto || ''),
    claimedAmount,
    amountPaid: 0,
    payments: [],
    lastReminderDate: '',
    reminderCount: 0,
    notes: String(formData.notes || '').trim().slice(0, 500),
    createdAt: new Date().toISOString(),
  };

  await saveResidentRecord(resident);
  return enrichHostelResident(resident, settings, []);
}

export async function submitPublicHostelRenewal({
  regId,
  utr,
  claimedAmount = 0,
  screenshot = '',
  notes = '',
} = {}) {
  const cleanRegId = String(regId || '').trim();
  const cleanUtr = String(utr || '').trim();
  if (!cleanRegId) throw new Error('Hostel Reg ID is required.');
  if (!cleanUtr) throw new Error('UTR or screenshot reference is required.');

  const payload = {
    regId: cleanRegId.slice(0, 40),
    utr: cleanUtr.slice(0, 40),
    claimedAmount: Math.max(0, Math.min(100000, Number(claimedAmount) || 0)),
    screenshot: String(screenshot || ''),
    notes: String(notes || '').slice(0, 500),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  const id = generateId('hren');
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_RESIDENTS_KEY, []);
    const updated = list.map((r) =>
      String(r.regId || '').toLowerCase() === cleanRegId.toLowerCase()
        ? {
            ...r,
            pendingRenewalUtr: payload.utr,
            pendingRenewalAmount: payload.claimedAmount,
            pendingRenewalScreenshot: payload.screenshot,
          }
        : r
    );
    writeLocalList(STORAGE_RESIDENTS_KEY, updated);
    return { id, ...payload };
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_renewals', id), payload);
  return { id, ...payload };
}

export async function submitPublicHostelTicket({
  regId,
  roomNumber,
  category = 'Other',
  priority = 'medium',
  description,
  photo = '',
} = {}) {
  const cleanReg = String(regId || '').trim().slice(0, 40);
  const cleanRoom = String(roomNumber || '').trim().slice(0, 20);
  const cleanDesc = String(description || '').trim().slice(0, 600);
  if (cleanReg.length < 4) throw new Error('Valid Hostel Reg ID is required.');
  if (!cleanRoom) throw new Error('Room number is required.');
  if (cleanDesc.length < 4) throw new Error('Please describe the issue briefly.');

  const validCategory = HOSTEL_TICKET_CATEGORIES.includes(category) ? category : 'Other';
  const validPriority = ['low', 'medium', 'high'].includes(priority) ? priority : 'medium';

  const id = generateId('tkt');
  const payload = {
    regId: cleanReg,
    roomNumber: cleanRoom,
    category: validCategory,
    priority: validPriority,
    description: cleanDesc,
    photo: String(photo || ''),
    status: 'open',
    resolutionNote: '',
    createdAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_TICKETS_KEY, []);
    writeLocalList(STORAGE_TICKETS_KEY, [{ id, ...payload }, ...list]);
    return { id, ...payload };
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_tickets', id), payload);
  return { id, ...payload };
}

export async function submitPublicHostelGatePass({
  regId,
  roomNumber,
  fromDate,
  returnDate,
  destination,
  reason,
} = {}) {
  const cleanReg = String(regId || '').trim().slice(0, 40);
  const cleanRoom = String(roomNumber || '').trim().slice(0, 20);
  if (cleanReg.length < 4) throw new Error('Valid Hostel Reg ID is required.');
  if (!cleanRoom) throw new Error('Room number is required.');
  if (!fromDate || !returnDate) throw new Error('Leave from-date and return-date are required.');
  if (String(returnDate) < String(fromDate)) {
    throw new Error('Expected return date cannot be earlier than leave from-date.');
  }

  const id = generateId('gp');
  const payload = {
    regId: cleanReg,
    roomNumber: cleanRoom,
    fromDate: String(fromDate).slice(0, 20),
    returnDate: String(returnDate).slice(0, 20),
    destination: String(destination || '').trim().slice(0, 160),
    reason: String(reason || '').trim().slice(0, 300),
    status: 'pending',
    adminNote: '',
    createdAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_GATEPASSES_KEY, []);
    writeLocalList(STORAGE_GATEPASSES_KEY, [{ id, ...payload }, ...list]);
    return { id, ...payload };
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_gatepasses', id), payload);
  return { id, ...payload };
}

// ── Admin Resident Operations ─────────────────────────────────────────────────

export async function createWalkInResident(formData) {
  const settings = await getCurrentHostelSettings();
  const roomType = ROOM_TYPES[formData.roomType] ? formData.roomType : 'double';
  const coolingType = COOLING_OPTIONS[formData.coolingType] ? formData.coolingType : 'none';
  const messIncluded = formData.messIncluded !== false;
  const defaultRent = getRoomMonthlyBaseRent(settings, roomType, coolingType, messIncluded);
  const monthlyRent =
    Number(formData.customRent) > 0 ? Number(formData.customRent) : defaultRent;
  const securityDeposit =
    formData.securityDeposit !== undefined && formData.securityDeposit !== ''
      ? Math.max(0, Number(formData.securityDeposit) || 0)
      : Number(settings.defaultSecurityDeposit || 0);
  const joinDate = formData.joinDate || getTodayISO();
  const nextDueDate = formData.nextDueDate || addDaysISO(joinDate, settings.rentDurationDays);
  const amountPaid =
    formData.amountPaid !== undefined && formData.amountPaid !== ''
      ? Math.max(0, Number(formData.amountPaid) || 0)
      : monthlyRent + securityDeposit;

  const payments =
    amountPaid > 0
      ? [
          {
            date: joinDate,
            amount: amountPaid,
            mode: formData.paymentMode || 'Cash / Counter',
            note: `Admission (Rent ₹${monthlyRent} + Deposit ₹${securityDeposit})`,
          },
        ]
      : [];

  const resident = {
    id: generateId('res'),
    regId: generateHostelRegId(),
    name: String(formData.name || '').trim(),
    phone: String(formData.phone || '').replace(/\D/g, '').slice(-10),
    email: String(formData.email || '').trim(),
    college: String(formData.college || '').trim(),
    guardianName: String(formData.guardianName || '').trim(),
    guardianPhone: String(formData.guardianPhone || '').replace(/\D/g, '').slice(-10),
    address: String(formData.address || '').trim(),
    roomType,
    coolingType,
    messIncluded,
    roomNumber: String(formData.roomNumber || '').trim(),
    bedLabel: String(formData.bedLabel || '').trim(),
    monthlyRent,
    securityDeposit,
    depositRefunded: false,
    electricityDue: 0,
    electricityBills: [],
    joinDate,
    nextDueDate,
    lifecycleStatus: 'active',
    paymentMode: formData.paymentMode || 'Cash / Counter',
    utr: String(formData.utr || '').trim(),
    paymentScreenshot: String(formData.paymentScreenshot || ''),
    studentPhoto: String(formData.studentPhoto || ''),
    aadhaarFrontPhoto: String(formData.aadhaarFrontPhoto || ''),
    aadhaarBackPhoto: String(formData.aadhaarBackPhoto || ''),
    guardianIdPhoto: String(formData.guardianIdPhoto || ''),
    amountPaid,
    payments,
    lastReminderDate: '',
    reminderCount: 0,
    notes: String(formData.notes || '').trim(),
    createdAt: new Date().toISOString(),
  };

  await saveResidentRecord(resident);
  await syncHostelPublicOccupancy(null, null, settings);
  await writeHostelAuditLog('walkin', `Added walk-in resident ${resident.name} (${resident.regId}) in ${resident.bedLabel || 'Unassigned'}`, {
    monthlyRent,
    securityDeposit,
  });
  return enrichHostelResident(resident, settings, []);
}

export async function approveHostelAdmission(
  residentId,
  {
    roomNumber,
    bedLabel,
    roomType,
    coolingType,
    messIncluded,
    customRent,
    securityDeposit,
    amountPaid,
    joinDate,
    paymentMode,
    utr,
    studentPhoto,
    aadhaarFrontPhoto,
    aadhaarBackPhoto,
    guardianIdPhoto,
  } = {}
) {
  const existing = await getResidentById(residentId);
  if (!existing) throw new Error('Resident record not found.');

  const settings = await getCurrentHostelSettings();
  const effRoomType = ROOM_TYPES[roomType] ? roomType : existing.roomType || 'double';
  const effCooling = COOLING_OPTIONS[coolingType] ? coolingType : existing.coolingType || 'none';
  const effMess = messIncluded !== undefined ? Boolean(messIncluded) : existing.messIncluded !== false;
  const expected = computeExpectedHostelPricing(
    { ...existing, roomType: effRoomType, coolingType: effCooling, messIncluded: effMess },
    settings
  );
  const effRent =
    Number(customRent) > 0
      ? Number(customRent)
      : existing.lifecycleStatus === 'pending'
        ? expected.expectedMonthlyRent
        : Number(existing.monthlyRent || expected.expectedMonthlyRent);
  const effDeposit =
    securityDeposit !== undefined && securityDeposit !== ''
      ? Math.max(0, Number(securityDeposit) || 0)
      : existing.lifecycleStatus === 'pending'
        ? expected.expectedSecurityDeposit
        : Number(existing.securityDeposit || 0);
  const effJoin = joinDate || existing.joinDate || getTodayISO();
  const effDue = addDaysISO(effJoin, settings.rentDurationDays);
  const paidNum =
    amountPaid !== undefined && amountPaid !== '' ? Math.max(0, Number(amountPaid) || 0) : 0;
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
            note: `Admission verified${utr ? ` (UTR: ${utr})` : ''}`,
          },
        ]
      : basePayments;

  const updated = {
    ...existing,
    roomNumber: roomNumber !== undefined ? roomNumber : existing.roomNumber,
    bedLabel: bedLabel !== undefined ? bedLabel : existing.bedLabel,
    roomType: effRoomType,
    coolingType: effCooling,
    messIncluded: effMess,
    monthlyRent: effRent,
    securityDeposit: effDeposit,
    joinDate: effJoin,
    nextDueDate: effDue,
    lifecycleStatus: 'active',
    paymentMode: effectiveMode,
    utr: utr !== undefined ? utr : existing.utr,
    studentPhoto: studentPhoto !== undefined ? studentPhoto : existing.studentPhoto || '',
    aadhaarFrontPhoto:
      aadhaarFrontPhoto !== undefined ? aadhaarFrontPhoto : existing.aadhaarFrontPhoto || '',
    aadhaarBackPhoto:
      aadhaarBackPhoto !== undefined ? aadhaarBackPhoto : existing.aadhaarBackPhoto || '',
    guardianIdPhoto:
      guardianIdPhoto !== undefined ? guardianIdPhoto : existing.guardianIdPhoto || '',
    amountPaid: paidNum,
    payments,
  };

  await saveResidentRecord(updated);
  await syncHostelPublicOccupancy(null, null, settings);
  await writeHostelAuditLog('approve', `Approved hostel admission ${updated.name} (${updated.regId}) → Bed ${updated.bedLabel || 'Counter'}`, {
    monthlyRent: effRent,
    securityDeposit: effDeposit,
  });
  return enrichHostelResident(updated, settings, []);
}

export async function collectHostelRentAndRenew(
  residentId,
  { customRent, clearElectricity = true, amountPaid, paymentMode = 'QR / UPI', note = '' } = {}
) {
  const existing = await getResidentById(residentId);
  if (!existing) throw new Error('Resident record not found.');

  const settings = await getCurrentHostelSettings();
  const today = getTodayISO();
  const remaining = diffDaysISO(existing.nextDueDate, today);
  const baseDate = remaining > 0 ? existing.nextDueDate : today;
  const newDueDate = addDaysISO(baseDate, settings.rentDurationDays);

  const effRent = Number(customRent) > 0 ? Number(customRent) : Number(existing.monthlyRent) || 8000;
  const elecDue = Number(existing.electricityDue) || 0;
  const expectedTotal = effRent + (clearElectricity ? elecDue : 0);
  const paidNum =
    amountPaid !== undefined && amountPaid !== '' ? Math.max(0, Number(amountPaid) || 0) : expectedTotal;
  const nextElecDue = clearElectricity ? Math.max(0, elecDue - Math.max(0, paidNum - effRent)) : elecDue;

  const payments = Array.isArray(existing.payments) ? [...existing.payments] : [];
  if (paidNum > 0) {
    payments.push({
      date: today,
      amount: paidNum,
      mode: paymentMode,
      note: note || `Monthly rent${clearElectricity && elecDue > 0 ? ` + Electricity ₹${elecDue}` : ''}`,
    });
  }

  const updated = {
    ...existing,
    monthlyRent: effRent,
    electricityDue: nextElecDue,
    nextDueDate: newDueDate,
    lifecycleStatus: 'active',
    paymentMode,
    amountPaid: paidNum,
    pendingRenewalUtr: '',
    pendingRenewalAmount: 0,
    pendingRenewalScreenshot: '',
    payments,
  };

  await saveResidentRecord(updated);

  if (isFirebaseConfigured() && firestoreHostelReady && existing.regId) {
    try {
      const services = await getFirebaseServices();
      if (services) {
        const { db, firestoreModule } = services;
        const q = firestoreModule.query(
          firestoreModule.collection(db, 'hostel_renewals'),
          firestoreModule.where('regId', '==', existing.regId)
        );
        const snap = await firestoreModule.getDocs(q);
        await Promise.all(snap.docs.map((d) => firestoreModule.deleteDoc(d.ref)));
      }
    } catch {
      // ignore cleanup error
    }
  }

  await syncHostelPublicOccupancy(null, null, settings);
  await writeHostelAuditLog('rent_collect', `Collected ₹${paidNum} from ${updated.name} (${updated.regId}); next due ${newDueDate}`);
  return enrichHostelResident(updated, settings, []);
}

export async function updateHostelResident(residentId, patch) {
  const existing = await getResidentById(residentId);
  if (!existing) throw new Error('Resident record not found.');

  const updated = {
    ...existing,
    ...patch,
    phone:
      patch.phone !== undefined
        ? String(patch.phone).replace(/\D/g, '').slice(-10)
        : existing.phone,
    guardianPhone:
      patch.guardianPhone !== undefined
        ? String(patch.guardianPhone).replace(/\D/g, '').slice(-10)
        : existing.guardianPhone,
    monthlyRent:
      patch.monthlyRent !== undefined && Number(patch.monthlyRent) > 0
        ? Number(patch.monthlyRent)
        : existing.monthlyRent,
  };

  await saveResidentRecord(updated);
  await syncHostelPublicOccupancy(null, null, null);
  await writeHostelAuditLog('edit', `Updated resident ${updated.name} (${updated.regId})`);
  return updated;
}

export async function checkoutHostelResident(
  residentId,
  { deductions = 0, refundAmount, checkoutDate, note = '' } = {}
) {
  const existing = await getResidentById(residentId);
  if (!existing) throw new Error('Resident record not found.');

  const effDate = checkoutDate || getTodayISO();
  const deposit = Number(existing.securityDeposit) || 0;
  const dedNum = Math.max(0, Number(deductions) || 0);
  const effRefund =
    refundAmount !== undefined && refundAmount !== ''
      ? Math.max(0, Number(refundAmount) || 0)
      : Math.max(0, deposit - dedNum - (Number(existing.electricityDue) || 0));

  const updated = {
    ...existing,
    previousRoomNumber: existing.roomNumber || existing.previousRoomNumber || '',
    previousBedLabel: existing.bedLabel || existing.previousBedLabel || '',
    roomNumber: '',
    bedLabel: '',
    checkoutDate: effDate,
    lifecycleStatus: 'left',
    depositRefunded: true,
    depositDeduction: dedNum,
    depositRefundAmount: effRefund,
    electricityDue: 0,
    notes: `${existing.notes ? `${existing.notes} | ` : ''}Checked out ${effDate}: Refund ₹${effRefund}${dedNum ? ` (Deducted ₹${dedNum})` : ''}${note ? ` — ${note}` : ''}`,
  };

  await saveResidentRecord(updated);
  await syncHostelPublicOccupancy(null, null, null);
  await writeHostelAuditLog('checkout', `Checked out ${updated.name} (${updated.regId}); vacated ${updated.previousBedLabel || 'none'}; deposit refund ₹${effRefund}`);
  return updated;
}

export async function rejoinHostelResident(
  residentId,
  { roomNumber = '', bedLabel = '', roomType, monthlyRent, securityDeposit, amountPaid, paymentMode = 'Cash / Counter' } = {}
) {
  const existing = await getResidentById(residentId);
  if (!existing) throw new Error('Resident record not found.');
  const settings = await getCurrentHostelSettings();
  const today = getTodayISO();
  const effRent = Number(monthlyRent) > 0 ? Number(monthlyRent) : Number(existing.monthlyRent) || 8000;
  const effDeposit =
    securityDeposit !== undefined && securityDeposit !== ''
      ? Math.max(0, Number(securityDeposit) || 0)
      : Number(settings.defaultSecurityDeposit || 0);
  const paidNum =
    amountPaid !== undefined && amountPaid !== '' ? Math.max(0, Number(amountPaid) || 0) : effRent + effDeposit;

  const payments = Array.isArray(existing.payments) ? [...existing.payments] : [];
  if (paidNum > 0) {
    payments.push({
      date: today,
      amount: paidNum,
      mode: paymentMode,
      note: 'Hostel rejoin admission',
    });
  }

  const updated = {
    ...existing,
    roomNumber: roomNumber || existing.previousRoomNumber || '',
    bedLabel: bedLabel || existing.previousBedLabel || '',
    roomType: roomType || existing.roomType || 'double',
    monthlyRent: effRent,
    securityDeposit: effDeposit,
    depositRefunded: false,
    joinDate: today,
    nextDueDate: addDaysISO(today, settings.rentDurationDays),
    checkoutDate: '',
    lifecycleStatus: 'active',
    paymentMode,
    amountPaid: paidNum,
    payments,
  };

  await saveResidentRecord(updated);
  await syncHostelPublicOccupancy(null, null, settings);
  await writeHostelAuditLog('rejoin', `Rejoined ${updated.name} (${updated.regId}) → ${updated.bedLabel || 'Counter'}`);
  return enrichHostelResident(updated, settings, []);
}

export async function removeHostelResident(residentId) {
  const existing = await getResidentById(residentId);
  const blobs = existing
    ? [
        existing.studentPhoto,
        existing.aadhaarFrontPhoto,
        existing.aadhaarBackPhoto,
        existing.guardianIdPhoto,
        existing.paymentScreenshot,
        existing.pendingRenewalScreenshot,
      ].filter(isRemoteBlobUrl)
    : [];

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const filtered = readLocalList(STORAGE_RESIDENTS_KEY, []).filter((r) => r.id !== residentId);
    writeLocalList(STORAGE_RESIDENTS_KEY, filtered);
  } else {
    const services = await getFirebaseServices();
    const { db, firestoreModule } = services;
    await firestoreModule.deleteDoc(firestoreModule.doc(db, 'hostel_residents', residentId));
    await syncHostelPublicOccupancy(null, null, null);
    if (existing) {
      await writeHostelAuditLog('delete', `Deleted resident ${existing.name} (${existing.regId})`);
    }
  }

  if (blobs.length > 0) {
    const token = await getLibraryAdminToken();
    await deleteRemoteBlobUrls(blobs, token);
  }
}

// ── Room, Electricity, Tickets, Gate Passes & Expenses ────────────────────────

export async function saveHostelRoom(roomPayload) {
  const roomNumber = String(roomPayload.roomNumber || '').trim();
  if (!roomNumber) throw new Error('Room number is required.');
  const building = String(roomPayload.building || 'PG 1').trim() || 'PG 1';
  const bSlug = building.toLowerCase().replace(/\W+/g, '');
  const rSlug = roomNumber.toLowerCase().replace(/\W+/g, '-');
  const roomType = ROOM_TYPES[roomPayload.roomType] ? roomPayload.roomType : 'double';
  const floor = normalizeFloorNumber(roomPayload.floor, 0);
  const room = {
    id: roomPayload.id || `${bSlug}-${rSlug}`,
    building,
    floor,
    roomNumber,
    displayLabel: String(roomPayload.displayLabel || `Room ${roomNumber}`).trim(),
    unitLabel: String(roomPayload.unitLabel || '').trim(),
    hasBalcony: Boolean(roomPayload.hasBalcony),
    roomType,
    coolingType: COOLING_OPTIONS[roomPayload.coolingType] ? roomPayload.coolingType : 'none',
    bedLabels:
      Array.isArray(roomPayload.bedLabels) && roomPayload.bedLabels.length > 0
        ? roomPayload.bedLabels
        : buildRoomBedLabels(roomNumber, roomType),
    status: roomPayload.status === 'maintenance' ? 'maintenance' : 'available',
    lastMeterReading: Math.max(0, Number(roomPayload.lastMeterReading) || 0),
    notes: String(roomPayload.notes || '').trim(),
  };

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_ROOMS_KEY, DEFAULT_HOSTEL_ROOMS);
    const idx = list.findIndex((r) => r.id === room.id);
    if (idx >= 0) list[idx] = room;
    else list.push(room);
    writeLocalList(STORAGE_ROOMS_KEY, sortHostelRooms(list));
  } else {
    const services = await getFirebaseServices();
    const { db, firestoreModule } = services;
    await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_rooms', room.id), room, {
      merge: true,
    });
    await syncHostelPublicOccupancy(null, null, null);
    await writeHostelAuditLog(
      'room_save',
      `Saved ${room.building} ${room.displayLabel} (${room.roomType}, ${room.coolingType})`
    );
  }
  return room;
}

export async function syncDefaultPgRooms() {
  const totalBedsCount = DEFAULT_HOSTEL_ROOMS.reduce(
    (sum, r) => sum + (Array.isArray(r.bedLabels) ? r.bedLabels.length : ROOM_TYPES[r.roomType]?.beds || 2),
    0
  );
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const existingRes = readLocalList(STORAGE_RESIDENTS_KEY, []);
    const occupiedOld = new Set(
      existingRes.filter((r) => r.lifecycleStatus !== 'left' && r.roomNumber).map((r) => String(r.roomNumber))
    );
    const existingRooms = readLocalList(STORAGE_ROOMS_KEY, []);
    const byId = new Map();
    for (const r of existingRooms) {
      if (isOutdatedStarterRoom(r) && !occupiedOld.has(String(r.roomNumber))) continue;
      byId.set(r.id, r);
    }
    for (const defRm of DEFAULT_HOSTEL_ROOMS) {
      byId.set(defRm.id, { ...(byId.get(defRm.id) || {}), ...defRm });
    }
    const mergedList = sortHostelRooms(Array.from(byId.values()));
    writeLocalList(STORAGE_ROOMS_KEY, mergedList);
    await writeHostelAuditLog(
      'room_sync',
      `Synced official PG 1 (13 rooms) & PG 2 (42 rooms) inventory — ${DEFAULT_HOSTEL_ROOMS.length} rooms, ${totalBedsCount} beds`
    );
    return { totalRooms: DEFAULT_HOSTEL_ROOMS.length, totalBeds: totalBedsCount };
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const [roomsSnap, resSnap] = await Promise.all([
    firestoreModule.getDocs(firestoreModule.collection(db, 'hostel_rooms')),
    firestoreModule.getDocs(firestoreModule.collection(db, 'hostel_residents')),
  ]);

  const occupiedRooms = new Set(
    resSnap.docs
      .map((d) => d.data())
      .filter((r) => r.lifecycleStatus !== 'left' && r.roomNumber)
      .map((r) => String(r.roomNumber))
  );

  const legacyToRemove = roomsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((r) => isOutdatedStarterRoom(r) && !occupiedRooms.has(String(r.roomNumber)));

  await Promise.all([
    ...legacyToRemove.map((r) => firestoreModule.deleteDoc(firestoreModule.doc(db, 'hostel_rooms', r.id))),
    ...DEFAULT_HOSTEL_ROOMS.map((rm) =>
      firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_rooms', rm.id), rm, { merge: true })
    ),
  ]);

  await syncHostelPublicOccupancy(null, null, null);
  await writeHostelAuditLog(
    'room_sync',
    `Synced PG 1 & PG 2 inventory (${DEFAULT_HOSTEL_ROOMS.length} rooms, ${totalBedsCount} beds; removed ${legacyToRemove.length} unoccupied outdated rooms)`
  );
  return { totalRooms: DEFAULT_HOSTEL_ROOMS.length, totalBeds: totalBedsCount };
}

export async function deleteHostelRoom(roomId) {
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const filtered = readLocalList(STORAGE_ROOMS_KEY, DEFAULT_HOSTEL_ROOMS).filter((r) => r.id !== roomId);
    writeLocalList(STORAGE_ROOMS_KEY, filtered);
    return;
  }
  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.deleteDoc(firestoreModule.doc(db, 'hostel_rooms', roomId));
  await syncHostelPublicOccupancy(null, null, null);
  await writeHostelAuditLog('room_delete', `Deleted room ${roomId}`);
}

export async function recordRoomElectricityBilling({
  room,
  roommates = [],
  prevReading,
  currReading,
  unitRate,
  billingMonth = '',
  note = '',
} = {}) {
  const prev = Math.max(0, Number(prevReading) || 0);
  const curr = Math.max(0, Number(currReading) || 0);
  if (curr <= prev) throw new Error('Current reading must be greater than previous reading.');
  if (!roommates.length) throw new Error('No active residents currently staying in this room.');

  const rate = Math.max(1, Number(unitRate) || 10);
  const units = curr - prev;
  const totalBill = Math.round(units * rate);
  const share = Math.round(totalBill / roommates.length);
  const monthLabel = billingMonth || getTodayISO().slice(0, 7);

  for (const res of roommates) {
    const prevBills = Array.isArray(res.electricityBills) ? [...res.electricityBills] : [];
    prevBills.unshift({
      date: getTodayISO(),
      month: monthLabel,
      roomNumber: room.roomNumber,
      units,
      totalBill,
      share,
      note: note || `${prev} → ${curr} (${units} units @ ₹${rate})`,
    });
    await saveResidentRecord({
      ...res,
      electricityDue: (Number(res.electricityDue) || 0) + share,
      electricityBills: prevBills.slice(0, 24),
    });
  }

  await saveHostelRoom({ ...room, lastMeterReading: curr });
  await writeHostelAuditLog(
    'electricity',
    `Room ${room.roomNumber}: ${units} units (₹${totalBill}) split across ${roommates.length} resident(s) → ₹${share} each`
  );
  return { units, totalBill, share, count: roommates.length };
}

export async function updateHostelTicketStatus(ticketId, { status, resolutionNote = '' } = {}) {
  const nextStatus = ['open', 'in_progress', 'resolved'].includes(status) ? status : 'resolved';
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_TICKETS_KEY, []).map((t) =>
      t.id === ticketId
        ? { ...t, status: nextStatus, resolutionNote, resolvedAt: new Date().toISOString() }
        : t
    );
    writeLocalList(STORAGE_TICKETS_KEY, list);
    return;
  }
  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.setDoc(
    firestoreModule.doc(db, 'hostel_tickets', ticketId),
    { status: nextStatus, resolutionNote, resolvedAt: new Date().toISOString() },
    { merge: true }
  );
  await writeHostelAuditLog('ticket', `Updated ticket ${ticketId} → ${nextStatus}`);
}

export async function createAdminHostelTicket(payload) {
  return submitPublicHostelTicket(payload);
}

export async function updateHostelGatePassStatus(passId, { status, adminNote = '' } = {}) {
  const nextStatus = ['pending', 'approved', 'rejected', 'returned'].includes(status)
    ? status
    : 'approved';
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_GATEPASSES_KEY, []).map((g) =>
      g.id === passId
        ? { ...g, status: nextStatus, adminNote, updatedAt: new Date().toISOString() }
        : g
    );
    writeLocalList(STORAGE_GATEPASSES_KEY, list);
    return;
  }
  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.setDoc(
    firestoreModule.doc(db, 'hostel_gatepasses', passId),
    { status: nextStatus, adminNote, updatedAt: new Date().toISOString() },
    { merge: true }
  );
  await writeHostelAuditLog('gatepass', `Gate pass ${passId} marked ${nextStatus}`);
}

export async function createAdminHostelGatePass(payload) {
  return submitPublicHostelGatePass(payload);
}

export async function addHostelExpense({ category, amount, date, mode = 'UPI / Bank', note = '' }) {
  const amt = Math.max(1, Number(amount) || 0);
  const exp = {
    id: generateId('exp'),
    category: HOSTEL_EXPENSE_CATEGORIES.includes(category) ? category : 'Other',
    amount: amt,
    date: date || getTodayISO(),
    mode,
    note: String(note || '').trim(),
    createdAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const list = readLocalList(STORAGE_EXPENSES_KEY, []);
    writeLocalList(STORAGE_EXPENSES_KEY, [exp, ...list]);
  } else {
    const services = await getFirebaseServices();
    const { db, firestoreModule } = services;
    await firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_expenses', exp.id), exp);
    await writeHostelAuditLog('expense', `Added expense ₹${amt} (${exp.category})`);
  }
  return exp;
}

export async function deleteHostelExpense(expenseId) {
  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    const filtered = readLocalList(STORAGE_EXPENSES_KEY, []).filter((e) => e.id !== expenseId);
    writeLocalList(STORAGE_EXPENSES_KEY, filtered);
    return;
  }
  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  await firestoreModule.deleteDoc(firestoreModule.doc(db, 'hostel_expenses', expenseId));
  await writeHostelAuditLog('expense_delete', `Deleted expense ${expenseId}`);
}

export async function updateHostelSettings(patch) {
  const current = await getCurrentHostelSettings();
  const next = mergeHostelSettings({ ...current, ...patch });

  if (!isFirebaseConfigured() || !firestoreHostelReady) {
    writeLocalSettings(next);
    await writeHostelAuditLog('settings', 'Updated Vidya Hostel settings');
    return next;
  }

  const services = await getFirebaseServices();
  const { db, firestoreModule } = services;
  const publicSettings = stripSecretsFromSettings(next);
  for (const key of SECRET_SETTING_KEYS) {
    publicSettings[key] = firestoreModule.deleteField();
  }
  const secretPayload = extractSecretsFromSettings(next);

  await Promise.all([
    firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_config', 'settings'), publicSettings, {
      merge: true,
    }),
    firestoreModule.setDoc(firestoreModule.doc(db, 'hostel_config', 'secrets'), secretPayload, {
      merge: true,
    }),
  ]);
  await syncHostelPublicOccupancy(null, null, next);
  await writeHostelAuditLog('settings', 'Updated Vidya Hostel configuration & API secrets');
  return next;
}

// ── Automated 3-Day WhatsApp Reminders & Guardian Escalations ─────────────────

export function buildHostelRenewalLink(resident, settings = DEFAULT_HOSTEL_SETTINGS) {
  const merged = mergeHostelSettings(settings);
  const configuredBase = String(merged.renewalBaseUrl || '').trim().replace(/\/+$/, '');
  const fallbackBase =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/hostel-register`
      : 'https://www.vidyagroups.in/hostel-register';
  const baseUrl = configuredBase || fallbackBase;
  if (!resident?.regId) return baseUrl;
  const params = new URLSearchParams();
  params.set('renew', String(resident.regId));
  params.set('amt', String(resident.totalPayableNow || resident.monthlyRent || 8000));
  if (resident.roomNumber) params.set('room', String(resident.roomNumber));
  if (resident.bedLabel) params.set('bed', String(resident.bedLabel));
  const firstName = String(resident.name || '').trim().split(/\s+/)[0];
  if (firstName) params.set('name', firstName);
  return `${baseUrl}?${params.toString()}`;
}

export function buildHostelReminderMessage(
  resident,
  settings = DEFAULT_HOSTEL_SETTINGS,
  { target = 'student' } = {}
) {
  const merged = mergeHostelSettings(settings);
  const template =
    target === 'guardian'
      ? merged.guardianTemplate || DEFAULT_HOSTEL_SETTINGS.guardianTemplate
      : merged.reminderTemplate || DEFAULT_HOSTEL_SETTINGS.reminderTemplate;
  const dueFormatted = resident.formattedDueDate || formatDateDisplay(resident.nextDueDate);
  const paymentLink = buildHostelRenewalLink(resident, merged);

  return template
    .replaceAll('{name}', resident.name || 'Resident')
    .replaceAll('{room}', resident.roomNumber || 'Reception')
    .replaceAll('{bed}', resident.bedLabel || 'Allotted')
    .replaceAll('{dueDate}', dueFormatted)
    .replaceAll('{daysNote}', resident.daysNote || '')
    .replaceAll('{rentAmount}', String(resident.monthlyRent || 8000))
    .replaceAll('{electricityDue}', String(resident.electricityDue || 0))
    .replaceAll('{totalDue}', String(resident.totalPayableNow || resident.monthlyRent || 8000))
    .replaceAll('{paymentLink}', paymentLink);
}

export function buildHostelWhatsAppUrl(
  resident,
  settings = DEFAULT_HOSTEL_SETTINGS,
  { target = 'student' } = {}
) {
  const rawPhone = target === 'guardian' ? resident.guardianPhone : resident.phone;
  const fullPhone = formatWhatsAppPhone(rawPhone);
  const text = encodeURIComponent(buildHostelReminderMessage(resident, settings, { target }));
  return `https://wa.me/${fullPhone}?text=${text}`;
}

export async function recordHostelReminderSent(residentId, channel = 'whatsapp') {
  const existing = await getResidentById(residentId);
  if (!existing) return null;
  const updated = {
    ...existing,
    lastReminderDate: getTodayISO(),
    lastReminderChannel: channel,
    reminderCount: (Number(existing.reminderCount) || 0) + 1,
  };
  await saveResidentRecord(updated);
  return updated;
}

export async function sendSmartHostelWhatsAppReminder(
  resident,
  settings = DEFAULT_HOSTEL_SETTINGS,
  { target = 'student' } = {}
) {
  const merged = mergeHostelSettings(settings);
  const rawPhone = target === 'guardian' ? resident.guardianPhone : resident.phone;
  const fullPhone = formatWhatsAppPhone(rawPhone);
  if (!fullPhone || fullPhone.length < 10) {
    throw new Error(`${target === 'guardian' ? 'Guardian' : 'Resident'} phone is missing or invalid.`);
  }

  const message = buildHostelReminderMessage(resident, merged, { target });
  const paymentLink = buildHostelRenewalLink(resident, merged);
  const dueFormatted = resident.formattedDueDate || formatDateDisplay(resident.nextDueDate);
  const qrInfo = resolveHostelQrImage(resident, merged);
  const isTest = resident.id === 'test';

  if (
    merged.whatsappAutoMode === 'meta_cloud_api' &&
    merged.whatsappPhoneNumberId &&
    merged.whatsappAccessToken
  ) {
    const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(
      merged.whatsappPhoneNumberId.trim()
    )}/messages`;
    const payload =
      qrInfo.type === 'dynamic' && qrInfo.qrUrl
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
    if (!isTest) await recordHostelReminderSent(resident.id, `whatsapp-api-${target}`);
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
        accountName: merged.whatsappAccountName || 'Vidya Boys Hostel',
        target,
        to: fullPhone,
        name: resident.name || 'Resident',
        regId: resident.regId || '',
        room: resident.roomNumber || 'Reception',
        bed: resident.bedLabel || '',
        amount: resident.totalPayableNow || resident.monthlyRent,
        dueDate: dueFormatted,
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
    if (!isTest) await recordHostelReminderSent(resident.id, `webhook-${target}`);
    return { mode: 'webhook', ok: true };
  }

  if (typeof window !== 'undefined') {
    window.open(buildHostelWhatsAppUrl(resident, merged, { target }), '_blank', 'noopener,noreferrer');
  }
  if (!isTest) await recordHostelReminderSent(resident.id, `whatsapp-${target}`);
  return { mode: 'link', ok: true };
}

let lastAutoDispatchDate = '';

export async function runAutoHostelRemindersIfEnabled(enrichedResidents, settings) {
  const merged = mergeHostelSettings(settings);
  if (!merged.autoDispatchOnOpen || merged.whatsappAutoMode === 'manual_link') {
    return { ran: false, sent: 0 };
  }
  const today = getTodayISO();
  if (lastAutoDispatchDate === today) return { ran: false, sent: 0 };

  const targets = enrichedResidents.filter(
    (r) =>
      (r.computedStatus === 'expiring_soon' || r.computedStatus === 'overdue') &&
      !r.remindedToday &&
      r.phone
  );
  if (targets.length === 0) {
    lastAutoDispatchDate = today;
    return { ran: true, sent: 0 };
  }

  lastAutoDispatchDate = today;
  let sent = 0;
  for (const res of targets) {
    try {
      await sendSmartHostelWhatsAppReminder(res, merged, { target: 'student' });
      sent += 1;
    } catch {
      // continue queue
    }
  }
  if (sent > 0) {
    await writeHostelAuditLog('auto_reminder', `Auto-dispatched ${sent} hostel fee reminder(s) on dashboard open`);
  }
  return { ran: true, sent };
}

// ── CSV Exports (with Formula-Injection Protection) ───────────────────────────

function safeCsvCell(val) {
  const rawStr = String(val ?? '');
  const safeStr = /^[=+\-@\t\r]/.test(rawStr) ? `'${rawStr}` : rawStr;
  if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
    return `"${safeStr.replaceAll('"', '""')}"`;
  }
  return safeStr;
}

function downloadCsvFile(filename, headers, rows) {
  if (typeof window === 'undefined') return;
  const csv = [headers, ...rows].map((row) => row.map(safeCsvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportHostelResidentsToCSV(residents) {
  const headers = [
    'Reg ID',
    'Name',
    'Phone',
    'Guardian Name',
    'Guardian Phone',
    'College',
    'Room',
    'Bed',
    'Room Type',
    'Cooling',
    'Mess',
    'Monthly Rent (INR)',
    'Security Deposit (INR)',
    'Electricity Due (INR)',
    'Join Date',
    'Next Due Date',
    'Status',
    'Total Paid (INR)',
    'UTR / Ref',
  ];
  const rows = residents.map((r) => [
    r.regId,
    r.name,
    r.phone,
    r.guardianName,
    r.guardianPhone,
    r.college || '',
    r.roomNumber || r.previousRoomNumber || 'Unassigned',
    r.bedLabel || r.previousBedLabel || 'Unassigned',
    r.roomType,
    r.coolingType,
    r.messIncluded ? 'Included' : 'Room Only',
    r.monthlyRent,
    r.securityDeposit,
    r.electricityDue,
    r.joinDate,
    r.nextDueDate,
    r.computedStatus,
    r.totalPaid,
    r.utr || '',
  ]);
  downloadCsvFile(`vidya-hostel-residents-${getTodayISO()}.csv`, headers, rows);
}

export function exportHostelLedgerToCSV(expenses) {
  const headers = ['Date', 'Category', 'Amount (INR)', 'Payment Mode', 'Note'];
  const rows = expenses.map((e) => [e.date, e.category, e.amount, e.mode, e.note || '']);
  downloadCsvFile(`vidya-hostel-expenses-${getTodayISO()}.csv`, headers, rows);
}
