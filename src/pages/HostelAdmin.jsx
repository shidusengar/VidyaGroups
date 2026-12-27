import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  AlertTriangle,
  Bed,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  IndianRupee,
  LogOut,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import AdminDevicesCard from '../components/AdminDevicesCard';
import AuditLogArchivePanel from '../components/AuditLogArchivePanel';
import KycImage from '../components/KycImage';
import PaginationBar from '../components/PaginationBar';
import StudentKycUploadGrid from '../components/StudentKycUploadGrid';
import VidyaLogo from '../components/Logo';
import {
  COOLING_OPTIONS,
  DEFAULT_HOSTEL_ROOMS,
  DEFAULT_HOSTEL_SETTINGS,
  HOSTEL_BUILDINGS,
  HOSTEL_EXPENSE_CATEGORIES,
  HOSTEL_TICKET_CATEGORIES,
  ROOM_TYPES,
  addHostelExpense,
  approveHostelAdmission,
  buildHostelWhatsAppUrl,
  buildRoomBedLabels,
  checkoutHostelResident,
  collectHostelRentAndRenew,
  computeHostelMetrics,
  createAdminHostelGatePass,
  createAdminHostelTicket,
  createWalkInResident,
  deleteHostelExpense,
  deleteHostelRoom,
  exportHostelLedgerToCSV,
  exportHostelResidentsToCSV,
  formatFloorLabel,
  getRoomMonthlyBaseRent,
  normalizeFloorNumber,
  recordHostelReminderSent,
  recordRoomElectricityBilling,
  rejoinHostelResident,
  removeHostelResident,
  runAutoHostelRemindersIfEnabled,
  saveHostelRoom,
  sendSmartHostelWhatsAppReminder,
  subscribeHostelStore,
  syncDefaultPgRooms,
  updateHostelGatePassStatus,
  updateHostelResident,
  updateHostelSettings,
  updateHostelTicketStatus,
} from '../services/hostelStore';
import {
  ALLOWED_ADMIN_EMAIL,
  changeLibraryAdminPassword,
  formatDateDisplay,
  getISTDateKey,
  getTodayISO,
  signOutLibraryAdmin,
  subscribeLibraryAuth,
} from '../services/libraryStore';
import { HOSTEL_KYC_PHOTO_SLOTS, compressImageFile } from '../utils/imageUpload';
import '../styles/library-lms.css';

const STATUS_META = {
  active: { label: 'Active', cls: 'lms-badge-active' },
  expiring_soon: { label: 'Due Soon', cls: 'lms-badge-expiring_soon' },
  overdue: { label: 'Rent Overdue', cls: 'lms-badge-overdue' },
  pending: { label: 'Pending', cls: 'lms-badge-pending' },
  left: { label: 'Checked Out', cls: 'lms-badge-left' },
};

const FILTER_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'expiring_soon', label: 'Expiring ≤3d' },
  { id: 'overdue', label: 'Rent Overdue' },
  { id: 'pending', label: 'Pending' },
  { id: 'on_leave', label: 'On Leave' },
  { id: 'left', label: 'Checked Out' },
];

export default function HostelAdmin({ embedded = false }) {
  const [storeState, setStoreState] = useState({
    residents: [],
    rooms: DEFAULT_HOSTEL_ROOMS,
    tickets: [],
    gatePasses: [],
    expenses: [],
    auditLogs: [],
    settings: DEFAULT_HOSTEL_SETTINGS,
    metrics: computeHostelMetrics([], DEFAULT_HOSTEL_ROOMS, [], [], [], DEFAULT_HOSTEL_SETTINGS),
    mode: 'local',
    loading: false,
    error: '',
  });
  const [adminUser, setAdminUser] = useState(null);

  const [activeTab, setActiveTab] = useState('residents');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [resPage, setResPage] = useState(1);
  const [resPageSize, setResPageSize] = useState(10);
  const [remPage, setRemPage] = useState(1);
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [toastMsg, setToastMsg] = useState('');
  const [sendingBulk, setSendingBulk] = useState(false);

  const [modal, setModal] = useState(null);
  const [roomModal, setRoomModal] = useState(null);
  const [receiptResident, setReceiptResident] = useState(null);
  const [docsResident, setDocsResident] = useState(null);

  const resTopRef = useRef(null);

  useEffect(() => {
    const unsubAuth = subscribeLibraryAuth((u) => setAdminUser(u));
    return () => unsubAuth();
  }, []);

  const isAuthenticated =
    Boolean(adminUser) && String(adminUser?.email || '').toLowerCase() === ALLOWED_ADMIN_EMAIL;

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const unsub = subscribeHostelStore((snap) => setStoreState(snap));
    return () => unsub();
  }, [isAuthenticated]);

  const {
    residents,
    rooms,
    tickets,
    gatePasses,
    expenses,
    auditLogs,
    settings,
    metrics,
    mode,
  } = storeState;

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? '' : curr)), 3800);
  };

  useEffect(() => {
    if (!isAuthenticated || residents.length === 0) return;
    runAutoHostelRemindersIfEnabled(residents, settings).then((res) => {
      if (res?.ran && res.sent > 0) {
        showToast(`Auto-Reminder Engine dispatched ${res.sent} hostel reminder(s) today!`);
      }
    });
  }, [isAuthenticated, residents, settings]);

  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return residents.filter((r) => {
      if (statusFilter === 'active') {
        if (!['active', 'expiring_soon', 'overdue'].includes(r.computedStatus)) return false;
      } else if (statusFilter === 'on_leave') {
        if (!r.isOnLeave) return false;
      } else if (statusFilter !== 'all' && r.computedStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.phone || '').toLowerCase().includes(q) ||
        String(r.guardianPhone || '').toLowerCase().includes(q) ||
        String(r.roomNumber || '').toLowerCase().includes(q) ||
        String(r.bedLabel || '').toLowerCase().includes(q) ||
        String(r.regId || '').toLowerCase().includes(q)
      );
    });
  }, [residents, statusFilter, searchQuery]);

  const totalResPages = Math.max(1, Math.ceil(filteredResidents.length / resPageSize));
  const safeResPage = Math.min(Math.max(1, resPage), totalResPages);
  const paginatedResidents = useMemo(() => {
    const start = (safeResPage - 1) * resPageSize;
    return filteredResidents.slice(start, start + resPageSize);
  }, [filteredResidents, safeResPage, resPageSize]);

  const reminderQueue = useMemo(() => {
    return residents
      .filter(
        (r) =>
          r.lifecycleStatus === 'active' &&
          (r.computedStatus === 'expiring_soon' ||
            r.computedStatus === 'overdue' ||
            r.electricityDue > 0)
      )
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [residents]);

  const REM_PAGE_SIZE = 10;
  const totalRemPages = Math.max(1, Math.ceil(reminderQueue.length / REM_PAGE_SIZE));
  const safeRemPage = Math.min(Math.max(1, remPage), totalRemPages);
  const paginatedReminders = useMemo(() => {
    const start = (safeRemPage - 1) * REM_PAGE_SIZE;
    return reminderQueue.slice(start, start + REM_PAGE_SIZE);
  }, [reminderQueue, safeRemPage]);

  const todayAuditCount = useMemo(() => {
    const tk = getISTDateKey();
    return auditLogs.filter((l) => (l.dateKey || getISTDateKey(l.createdAt)) === tk).length;
  }, [auditLogs]);

  const floorNumbers = useMemo(() => {
    const relevant =
      buildingFilter === 'all'
        ? rooms
        : rooms.filter((r) => String(r.building || 'PG 1') === buildingFilter);
    return Array.from(new Set(relevant.map((r) => normalizeFloorNumber(r.floor, 0)))).sort(
      (a, b) => a - b
    );
  }, [rooms, buildingFilter]);

  const visibleRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (buildingFilter !== 'all' && String(r.building || 'PG 1') !== buildingFilter) {
        return false;
      }
      if (floorFilter !== 'all' && normalizeFloorNumber(r.floor, 0) !== Number(floorFilter)) {
        return false;
      }
      return true;
    });
  }, [rooms, buildingFilter, floorFilter]);

  const handleSendWhatsApp = async (resident, target = 'student') => {
    try {
      const res = await sendSmartHostelWhatsAppReminder(resident, settings, { target });
      showToast(
        res.mode === 'link'
          ? `Opened WhatsApp chat for ${target === 'guardian' ? `${resident.name}'s Guardian` : resident.name}`
          : `Auto-dispatched WhatsApp notice to ${resident.name}!`
      );
    } catch (err) {
      if (typeof window !== 'undefined') {
        window.open(buildHostelWhatsAppUrl(resident, settings, { target }), '_blank', 'noopener,noreferrer');
      }
      await recordHostelReminderSent(resident.id, `whatsapp-${target}`);
      showToast(`API fallback (${err?.message || 'error'}): opened WhatsApp chat.`);
    }
  };

  const handleSendAllReminders = async () => {
    const targets = reminderQueue.filter((r) => !r.remindedToday && r.phone);
    if (targets.length === 0) {
      showToast('All due hostel residents have already been reminded today.');
      return;
    }
    setSendingBulk(true);
    let sent = 0;
    let failed = 0;
    for (const res of targets) {
      try {
        await sendSmartHostelWhatsAppReminder(res, settings, { target: 'student' });
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    setSendingBulk(false);
    showToast(`Hostel reminder dispatch finished: ${sent} sent${failed ? `, ${failed} failed` : ''}.`);
  };

  const handleDeleteResident = async (resident) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Permanently delete ${resident.name} (${resident.regId}) and their KYC photos?`)
    ) {
      return;
    }
    await removeHostelResident(resident.id);
    showToast(`Deleted hostel resident ${resident.name}.`);
  };

  return (
    <div className="lms-admin-shell">
      {!embedded && (
        <Helmet bodyAttributes={{ class: 'theme-hostel' }}>
          <title>Hostel Management Dashboard | Vidya Boys Hostel</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
      )}

      <div className="lms-admin-container">
        {/* Top Bar */}
        <div className="lms-admin-topbar">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(1.45rem, 3vw, 2rem)', color: 'var(--text-dark)' }}>
                Hostel Management System
              </h1>
              <span className={`lms-mode-badge ${mode}`}>
                <Database size={12} /> {mode === 'firebase' ? 'Firebase Cloud Live' : 'Local Mode'}
              </span>
              {adminUser?.email && (
                <span className="lms-mode-badge firebase">
                  <ShieldCheck size={12} /> {adminUser.email}
                </span>
              )}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              Manage beds, automated 3-day rent &amp; guardian reminders, room electricity splitting, complaints, gate passes &amp; P&amp;L.
            </p>
          </div>

          <div className="lms-topbar-actions">
            <button
              type="button"
              className="lms-btn lms-btn-primary"
              style={{ background: 'var(--hostel-color)' }}
              onClick={() => setModal({ type: 'walkin' })}
            >
              <Plus size={16} /> Walk-in Admission
            </button>
            <a href="https://www.vidyagroups.in/hostel-register" target="_blank" rel="noreferrer" className="lms-btn lms-btn-outline">
              <ExternalLink size={15} /> Student Portal
            </a>
            <a href="/hostel-qr-card.html" target="_blank" rel="noreferrer" className="lms-btn lms-btn-outline">
              <QrCode size={15} /> Reception QR Poster
            </a>
            <button
              type="button"
              className="lms-btn lms-btn-outline"
              onClick={() => exportHostelResidentsToCSV(residents)}
            >
              <Download size={15} /> Export CSV
            </button>
            {!embedded && (
              <button type="button" className="lms-btn lms-btn-outline" onClick={signOutLibraryAdmin}>
                <LogOut size={15} /> Logout
              </button>
            )}
          </div>
        </div>

        {toastMsg && (
          <div style={{ background: '#1e3a8a', color: 'white', padding: '10px 14px', borderRadius: 10, marginBottom: 16, fontSize: 13, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{toastMsg}</span>
            <button type="button" onClick={() => setToastMsg('')} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* 6 KPI Cards */}
        <div className="lms-kpi-grid">
          <button
            type="button"
            className={`lms-kpi-card ${activeTab === 'rooms' ? 'selected' : ''}`}
            onClick={() => setActiveTab('rooms')}
          >
            <Bed size={20} color="#2563eb" />
            <div className="lms-kpi-num">{metrics.occupiedBedsCount}/{metrics.totalBeds}</div>
            <div className="lms-kpi-label">Bed Occupancy ({metrics.occupancyPercent}%)</div>
            <div className="lms-kpi-sub">{metrics.availableBedsCount} beds open · {metrics.onLeaveCount} on leave</div>
          </button>

          <button
            type="button"
            className="lms-kpi-card"
            onClick={() => {
              setStatusFilter('expiring_soon');
              setActiveTab('residents');
            }}
          >
            <Clock size={20} color="#d97706" />
            <div className="lms-kpi-num">{metrics.expiringSoon}</div>
            <div className="lms-kpi-label">Expiring ≤ {settings.reminderDaysBefore} Days</div>
            <div className="lms-kpi-sub">{metrics.overdue} rent overdue</div>
          </button>

          <button
            type="button"
            className="lms-kpi-card"
            onClick={() => setActiveTab('electricity')}
          >
            <Zap size={20} color="#eab308" />
            <div className="lms-kpi-num">₹{metrics.pendingElectricityDue.toLocaleString('en-IN')}</div>
            <div className="lms-kpi-label">Unpaid Electricity</div>
            <div className="lms-kpi-sub">Click for room meter billing</div>
          </button>

          <button
            type="button"
            className="lms-kpi-card"
            onClick={() => setActiveTab('accounts')}
          >
            <IndianRupee size={20} color="#16a34a" />
            <div className="lms-kpi-num">₹{metrics.monthlyCollection.toLocaleString('en-IN')}</div>
            <div className="lms-kpi-label">Monthly Collection</div>
            <div className="lms-kpi-sub">
              Net Profit: ₹{metrics.netMonthlyProfit.toLocaleString('en-IN')}
            </div>
          </button>

          <button
            type="button"
            className="lms-kpi-card"
            onClick={() => {
              setStatusFilter('pending');
              setActiveTab('residents');
            }}
          >
            <UserPlus size={20} color="#2563eb" />
            <div className="lms-kpi-num">{metrics.pending}</div>
            <div className="lms-kpi-label">Pending Admissions</div>
            <div className="lms-kpi-sub">Deposits held: ₹{metrics.totalSecurityDepositsHeld.toLocaleString('en-IN')}</div>
          </button>

          <button
            type="button"
            className="lms-kpi-card"
            onClick={() => setActiveTab('tickets')}
          >
            <Wrench size={20} color="#dc2626" />
            <div className="lms-kpi-num">{metrics.openTicketsCount} / {metrics.pendingGatePassesCount}</div>
            <div className="lms-kpi-label">Tickets / Gate Passes</div>
            <div className="lms-kpi-sub">Open complaints &amp; leave queue</div>
          </button>
        </div>

        {/* 8 Navigation Tabs */}
        <div className="lms-tabs">
          <button type="button" className={`lms-tab ${activeTab === 'residents' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('residents')}>
            <Users size={15} /> Residents ({residents.length})
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'rooms' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('rooms')}>
            <Bed size={15} /> Floor &amp; Room Map ({metrics.availableBedsCount} Free)
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'reminders' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('reminders')}>
            <Bell size={15} /> 3-Day Auto Reminders ({reminderQueue.length})
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'electricity' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('electricity')}>
            <Zap size={15} /> Electricity Split
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'tickets' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('tickets')}>
            <Wrench size={15} /> Complaints &amp; Gate Passes ({metrics.openTicketsCount + metrics.pendingGatePassesCount})
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'accounts' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('accounts')}>
            <Wallet size={15} /> Accounts &amp; P&amp;L
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'audit' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('audit')}>
            <ShieldCheck size={15} /> Security &amp; Audit ({todayAuditCount} Today)
          </button>
          <button type="button" className={`lms-tab ${activeTab === 'settings' ? 'active hms-tab-active' : ''}`} onClick={() => setActiveTab('settings')}>
            <Settings size={15} /> Hostel Settings
          </button>
        </div>

        {/* ── TAB 1: RESIDENTS TABLE ── */}
        {activeTab === 'residents' && (
          <div ref={resTopRef}>
            <div className="lms-toolbar">
              <div className="lms-search-box">
                <Search size={15} className="lms-search-icon" />
                <input
                  id="hms-res-search"
                  name="hostelResidentSearch"
                  type="text"
                  aria-label="Search hostel residents"
                  placeholder="Search name, mobile, parent mobile, room, bed, or VH-ID..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setResPage(1);
                  }}
                />
              </div>
              <div className="lms-filter-pills">
                {FILTER_PILLS.map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    className={`lms-filter-pill ${statusFilter === pill.id ? 'active' : ''}`}
                    onClick={() => {
                      setStatusFilter(pill.id);
                      setResPage(1);
                    }}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredResidents.length === 0 ? (
              <div className="lms-card" style={{ textAlign: 'center', padding: 36 }}>
                <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
                  No hostel residents match this filter yet.
                </p>
                <button
                  type="button"
                  className="lms-btn lms-btn-primary"
                  style={{ background: 'var(--hostel-color)' }}
                  onClick={() => setModal({ type: 'walkin' })}
                >
                  <Plus size={15} /> Add Walk-in Admission
                </button>
              </div>
            ) : (
              <>
                <div className="lms-table-wrap">
                  <table className="lms-table">
                    <thead>
                      <tr>
                        <th>Resident</th>
                        <th>Room &amp; Bed</th>
                        <th>Rent &amp; Dues</th>
                        <th>Cycle &amp; Status</th>
                        <th>Docs &amp; Proof</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedResidents.map((res) => {
                        const meta = STATUS_META[res.computedStatus] || STATUS_META.active;
                        const kycCount = [
                          res.studentPhoto,
                          res.aadhaarFrontPhoto,
                          res.aadhaarBackPhoto,
                          res.guardianIdPhoto,
                        ].filter(Boolean).length;

                        return (
                          <tr key={res.id}>
                            <td>
                              <strong>{res.name}</strong>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {res.regId} · +91 {res.phone}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                Guardian: {res.guardianName} (+91 {res.guardianPhone})
                              </div>
                              {res.isOnLeave && (
                                <span className="lms-badge lms-badge-pending" style={{ marginTop: 3 }}>
                                  Home Leave Till {res.activeGatePass?.returnDate}
                                </span>
                              )}
                            </td>

                            <td>
                              {res.bedLabel ? (
                                <span className="lms-seat-pill" style={{ background: '#eff6ff', color: '#1e3a8a', borderColor: '#bfdbfe' }}>
                                  {res.bedLabel}
                                </span>
                              ) : (
                                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                  {res.previousBedLabel ? `Prev: ${res.previousBedLabel}` : 'Unassigned'}
                                </span>
                              )}
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                                {ROOM_TYPES[res.roomType]?.label} · {COOLING_OPTIONS[res.coolingType]?.label?.split(' ')[0]} ·{' '}
                                {res.messIncluded ? 'Mess ✓' : 'Room Only'}
                              </div>
                            </td>

                            <td>
                              <strong>₹{res.monthlyRent.toLocaleString('en-IN')}/mo</strong>
                              {res.electricityDue > 0 && (
                                <div style={{ fontSize: 11, color: '#b45309', fontWeight: 700 }}>
                                  ⚡ Electricity Due: ₹{res.electricityDue}
                                </div>
                              )}
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                Deposit: ₹{res.securityDeposit} {res.depositRefunded ? '(Refunded)' : '(Held)'}
                              </div>
                              {res.isSecurityFlagged && (
                                <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 700 }}>
                                  ⚠ Fee Mismatch (True: ₹{res.expectedMonthlyRent})
                                </div>
                              )}
                              {res.pendingRenewalUtr && (
                                <div style={{ fontSize: 11, color: '#1d4ed8', fontWeight: 700 }}>
                                  Renewal Proof: {res.pendingRenewalUtr}
                                </div>
                              )}
                            </td>

                            <td>
                              <span className={`lms-badge ${meta.cls}`}>{meta.label}</span>
                              <div style={{ fontSize: 11, marginTop: 4, fontWeight: 600 }}>{res.daysNote}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                Due: {res.formattedDueDate}
                              </div>
                            </td>

                            <td>
                              {(() => {
                                const hasMandatoryKyc = Boolean(
                                  res.studentPhoto && res.aadhaarFrontPhoto && res.aadhaarBackPhoto
                                );
                                if (kycCount > 0 || res.paymentScreenshot || res.pendingRenewalScreenshot) {
                                  return (
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-outline lms-btn-sm"
                                      style={
                                        hasMandatoryKyc
                                          ? { borderColor: '#86efac', background: '#f0fdf4', color: '#166534' }
                                          : { borderColor: '#fde68a', background: '#fffbeb', color: '#92400e' }
                                      }
                                      onClick={() => setDocsResident(res)}
                                      title={
                                        hasMandatoryKyc
                                          ? 'Mandatory Photo & Aadhaar uploaded'
                                          : 'Missing mandatory Photo or Aadhaar (Front/Back)'
                                      }
                                    >
                                      <Eye size={13} /> KYC {kycCount}/4{hasMandatoryKyc ? ' ✓' : ' !'}
                                    </button>
                                  );
                                }
                                return <span style={{ fontSize: 11, color: '#92400e', fontWeight: 600 }}>No docs</span>;
                              })()}
                            </td>

                            <td>
                              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                                {res.computedStatus === 'pending' && (
                                  <button
                                    type="button"
                                    className="lms-btn lms-btn-green lms-btn-sm"
                                    onClick={() => setModal({ type: 'approve', resident: res })}
                                  >
                                    <UserCheck size={13} /> Approve
                                  </button>
                                )}
                                {res.lifecycleStatus === 'active' && (
                                  <>
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-primary lms-btn-sm"
                                      style={{ background: 'var(--hostel-color)' }}
                                      onClick={() => setModal({ type: 'rent', resident: res })}
                                    >
                                      {res.pendingRenewalUtr ? 'Verify Rent' : 'Collect Rent'}
                                    </button>
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-green lms-btn-sm"
                                      onClick={() => handleSendWhatsApp(res, 'student')}
                                      title="Send WhatsApp reminder"
                                    >
                                      <MessageCircle size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-amber lms-btn-sm"
                                      onClick={() => setModal({ type: 'checkout', resident: res })}
                                      title="Checkout & Settle Deposit"
                                    >
                                      <UserX size={13} /> Checkout
                                    </button>
                                  </>
                                )}
                                {res.lifecycleStatus === 'left' && (
                                  <button
                                    type="button"
                                    className="lms-btn lms-btn-green lms-btn-sm"
                                    onClick={() => setModal({ type: 'rejoin', resident: res })}
                                  >
                                    Rejoin
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="lms-btn lms-btn-outline lms-btn-sm"
                                  onClick={() => setReceiptResident(res)}
                                  title="Digital Rent Receipt"
                                >
                                  <Printer size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="lms-btn lms-btn-outline lms-btn-sm"
                                  onClick={() => setModal({ type: 'edit', resident: res })}
                                  title="Edit Resident"
                                >
                                  <Edit3 size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="lms-btn lms-btn-outline lms-btn-sm"
                                  style={{ color: '#b91c1c' }}
                                  onClick={() => handleDeleteResident(res)}
                                  title="Delete permanently"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <PaginationBar
                  currentPage={safeResPage}
                  totalItems={filteredResidents.length}
                  pageSize={resPageSize}
                  onPageChange={(p) => {
                    setResPage(p);
                    resTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  onPageSizeChange={(sz) => {
                    setResPageSize(sz);
                    setResPage(1);
                  }}
                  itemLabel="residents"
                />
              </>
            )}
          </div>
        )}

        {/* ── TAB 2: FLOOR & ROOM MAP ── */}
        {activeTab === 'rooms' && (
          <div className="lms-card">
            <div className="lms-card-header">
              <div>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
                  Live Floor, Room &amp; Bed Map
                </h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Click an empty bed to assign a Walk-in resident, or manage room cooling/maintenance status.
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className={`lms-filter-pill ${buildingFilter === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      setBuildingFilter('all');
                      setFloorFilter('all');
                    }}
                  >
                    All PGs ({rooms.length})
                  </button>
                  {HOSTEL_BUILDINGS.map((pg) => (
                    <button
                      key={pg}
                      type="button"
                      className={`lms-filter-pill ${buildingFilter === pg ? 'active' : ''}`}
                      onClick={() => {
                        setBuildingFilter(pg);
                        setFloorFilter('all');
                      }}
                    >
                      {pg} ({rooms.filter((r) => String(r.building || 'PG 1') === pg).length})
                    </button>
                  ))}
                  <button
                    type="button"
                    className="lms-btn lms-btn-outline lms-btn-sm"
                    onClick={async () => {
                      if (
                        !window.confirm(
                          'Sync official PG 1 (13 rooms) & PG 2 (42 rooms) — 55 rooms / 108 beds? Occupied rooms & residents will NOT be deleted.'
                        )
                      ) {
                        return;
                      }
                      const res = await syncDefaultPgRooms();
                      showToast(`Synced ${res.totalRooms} rooms (${res.totalBeds} beds) across PG 1 & PG 2!`);
                    }}
                  >
                    Sync PG 1 &amp; PG 2
                  </button>
                  <button
                    type="button"
                    className="lms-btn lms-btn-primary lms-btn-sm"
                    style={{ background: 'var(--hostel-color)' }}
                    onClick={() => setRoomModal({ mode: 'create' })}
                  >
                    <Plus size={14} /> Add Room
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className={`lms-filter-pill ${floorFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setFloorFilter('all')}
                  >
                    All Floors
                  </button>
                  {floorNumbers.map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      className={`lms-filter-pill ${floorFilter !== 'all' && Number(floorFilter) === fl ? 'active' : ''}`}
                      onClick={() => setFloorFilter(fl)}
                    >
                      {formatFloorLabel(fl)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="hms-admin-rooms-grid">
              {visibleRooms.map((rm) => {
                const beds = Array.isArray(rm.bedLabels)
                  ? rm.bedLabels
                  : buildRoomBedLabels(rm.roomNumber, rm.roomType);
                return (
                  <div key={rm.id} className={`hms-admin-room-card ${rm.status === 'maintenance' ? 'maintenance' : ''}`}>
                    <div className="hms-admin-room-head">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="hms-pg-badge">{rm.building || 'PG 1'}</span>
                          <strong>{rm.displayLabel || `Room ${rm.roomNumber}`}</strong>
                          {rm.hasBalcony && <span className="hms-balcony-badge">Balcony</span>}
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 2 }}>
                          {formatFloorLabel(rm.floor)}
                          {rm.unitLabel ? ` · ${rm.unitLabel}` : ''} · {ROOM_TYPES[rm.roomType]?.label} · ⚡ {rm.lastMeterReading || 0}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="lms-btn lms-btn-outline lms-btn-sm"
                        onClick={() => setRoomModal({ mode: 'edit', room: rm })}
                      >
                        <Edit3 size={12} />
                      </button>
                    </div>

                    {rm.status === 'maintenance' ? (
                      <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700, padding: '8px 0' }}>
                        Under Maintenance
                      </div>
                    ) : (
                      <div className="hms-admin-beds-col">
                        {beds.map((bed) => {
                          const occ = metrics.occupiedBedMap[bed];
                          if (!occ) {
                            return (
                              <button
                                key={bed}
                                type="button"
                                className="hms-admin-bed-row free"
                                onClick={() =>
                                  setModal({
                                    type: 'walkin',
                                    presetRoom: rm.roomNumber,
                                    presetBed: bed,
                                    presetRoomType: rm.roomType,
                                    presetCooling: rm.coolingType,
                                  })
                                }
                              >
                                <span>{bed}</span>
                                <span style={{ color: '#166534', fontWeight: 700 }}>+ Free (Assign)</span>
                              </button>
                            );
                          }
                          return (
                            <button
                              key={bed}
                              type="button"
                              className={`hms-admin-bed-row ${occ.isOnLeave ? 'leave' : 'occupied'}`}
                              onClick={() => setModal({ type: 'rent', resident: occ })}
                            >
                              <span>
                                <strong>{bed}</strong> · {occ.name.split(' ')[0]}
                              </span>
                              <span style={{ fontSize: 11 }}>
                                {occ.isOnLeave ? 'On Leave' : occ.daysNote}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 3: AUTOMATED 3-DAY REMINDERS ── */}
        {activeTab === 'reminders' && (
          <div className="lms-card">
            <div className="lms-card-header">
              <div>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
                  Automated 3-Day Rent &amp; Guardian Reminder Queue
                </h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Lists residents expiring in ≤ {settings.reminderDaysBefore} days, overdue accounts, and pending electricity bills. Auto-dispatch:{' '}
                  <strong>{settings.autoDispatchOnOpen ? 'ENABLED' : 'Manual / Link Mode'}</strong>.
                </p>
              </div>
              <button
                type="button"
                className="lms-btn lms-btn-green"
                disabled={sendingBulk || reminderQueue.length === 0}
                onClick={handleSendAllReminders}
              >
                <Send size={15} /> {sendingBulk ? 'Dispatching...' : `Send All Due (${reminderQueue.length})`}
              </button>
            </div>

            {reminderQueue.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                🎉 All active hostel accounts are clear and have more than {settings.reminderDaysBefore} days remaining!
              </p>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {paginatedReminders.map((res) => (
                    <div key={res.id} className="lms-reminder-row">
                      <div>
                        <strong>{res.name}</strong> ({res.regId}) ·{' '}
                        <span className={`lms-badge ${STATUS_META[res.computedStatus]?.cls || 'lms-badge-active'}`}>
                          {res.daysNote}
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                          Bed {res.bedLabel || 'Reception'} · Rent ₹{res.monthlyRent}
                          {res.electricityDue > 0 ? ` + Electricity ₹${res.electricityDue}` : ''} ={' '}
                          <strong>₹{res.totalPayableNow}</strong> · Due {res.formattedDueDate}
                        </div>
                        {res.remindedToday && (
                          <div style={{ fontSize: 11, color: '#166534', fontWeight: 700, marginTop: 2 }}>
                            ✓ Reminded Today ({res.lastReminderChannel})
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="lms-btn lms-btn-green lms-btn-sm"
                          onClick={() => handleSendWhatsApp(res, 'student')}
                        >
                          <Send size={13} /> Student WhatsApp
                        </button>
                        {res.guardianPhone && (
                          <button
                            type="button"
                            className={`lms-btn lms-btn-sm ${res.needsGuardianEscalation ? 'lms-btn-amber' : 'lms-btn-outline'}`}
                            onClick={() => handleSendWhatsApp(res, 'guardian')}
                          >
                            <AlertTriangle size={13} /> Parent Alert
                          </button>
                        )}
                        <button
                          type="button"
                          className="lms-btn lms-btn-primary lms-btn-sm"
                          style={{ background: 'var(--hostel-color)' }}
                          onClick={() => setModal({ type: 'rent', resident: res })}
                        >
                          Collect ₹{res.totalPayableNow}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <PaginationBar
                  currentPage={safeRemPage}
                  totalItems={reminderQueue.length}
                  pageSize={REM_PAGE_SIZE}
                  onPageChange={setRemPage}
                  itemLabel="reminders"
                />
              </>
            )}

            <div style={{ marginTop: 16, padding: 14, borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: 12, color: '#1e3a8a', lineHeight: 1.6 }}>
              <strong>Vercel Daily Cloud Cron Ready (`/api/cron-reminders` at 9:00 AM IST):</strong> Configure{' '}
              <code>CRON_SECRET</code> &amp; <code>REMINDER_WEBHOOK_URL</code> in Vercel Environment Variables, or enable Meta WhatsApp Cloud API +{' '}
              <strong>Auto-Dispatch on Dashboard Open</strong> inside Hostel Settings.
            </div>
          </div>
        )}

        {/* ── TAB 4: ELECTRICITY BILLING & ROOMMATE SPLIT ── */}
        {activeTab === 'electricity' && (
          <ElectricityBillingPanel
            rooms={rooms}
            residents={residents}
            defaultUnitRate={settings.electricityUnitRate}
            onBilled={showToast}
          />
        )}

        {/* ── TAB 5: MAINTENANCE TICKETS & GATE PASSES ── */}
        {activeTab === 'tickets' && (
          <TicketsAndPassesPanel
            tickets={tickets}
            gatePasses={gatePasses}
            residents={residents}
            onNotify={showToast}
          />
        )}

        {/* ── TAB 6: ACCOUNTS, EXPENSES & P&L ── */}
        {activeTab === 'accounts' && (
          <AccountsPanel
            expenses={expenses}
            residents={residents}
            metrics={metrics}
            onNotify={showToast}
          />
        )}

        {/* ── TAB 7: SECURITY & AUDIT LOG ── */}
        {activeTab === 'audit' && (
          <div className="lms-card">
            <div className="lms-card-header">
              <div>
                <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
                  Zero-Trust Hostel Security &amp; Audit Trail
                </h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Resident KYC &amp; phone records are restricted to authenticated Admin only. Every critical action is recorded.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {[
                'Zero-Trust Firestore PII Lock',
                'Private KYC Blobs (vidya-hostel/)',
                'Rent & Deposit Tamper Guard',
                'Write-Only Tickets & Gate Passes',
                'CSV Formula-Injection Guard',
                'Max 3 Active Devices Lock',
              ].map((b) => (
                <span key={b} className="lms-badge lms-badge-active">✓ {b}</span>
              ))}
            </div>
            <AdminDevicesCard onNotify={showToast} />
            <AuditLogArchivePanel
              liveLogs={auditLogs}
              collectionName="hostel_audit_logs"
              moduleLabel="Vidya Boys Hostel"
              accentColor="var(--hostel-color)"
            />
          </div>
        )}

        {/* ── TAB 8: HOSTEL SETTINGS ── */}
        {activeTab === 'settings' && (
          <HostelSettingsPanel settings={settings} onSaved={showToast} />
        )}
      </div>

      {/* ── MODALS ── */}
      {modal && (
        <ResidentActionModal
          key={`${modal.type}-${modal.resident?.id || modal.presetBed || 'new'}`}
          modal={modal}
          settings={settings}
          rooms={rooms}
          occupiedBedMap={metrics.occupiedBedMap}
          onClose={() => setModal(null)}
          onDone={(msg) => {
            setModal(null);
            showToast(msg);
          }}
        />
      )}

      {roomModal && (
        <HostelRoomModal
          roomModal={roomModal}
          onClose={() => setRoomModal(null)}
          onDone={(msg) => {
            setRoomModal(null);
            showToast(msg);
          }}
        />
      )}

      {receiptResident && (
        <HostelReceiptModal
          resident={receiptResident}
          settings={settings}
          onClose={() => setReceiptResident(null)}
        />
      )}

      {docsResident && (
        <HostelDocsModal
          resident={docsResident}
          onClose={() => setDocsResident(null)}
        />
      )}
    </div>
  );
}

// ── Electricity Split Billing Sub-Panel ───────────────────────────────────────

function ElectricityBillingPanel({ rooms, residents, defaultUnitRate, onBilled }) {
  const [roomId, setRoomId] = useState(rooms[0]?.id || '');
  const selectedRoom = rooms.find((r) => r.id === roomId) || rooms[0];
  const [prevReading, setPrevReading] = useState(String(selectedRoom?.lastMeterReading || 0));
  const [currReading, setCurrReading] = useState('');
  const [unitRate, setUnitRate] = useState(String(defaultUnitRate || 9));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const activeRoommates = useMemo(() => {
    if (!selectedRoom) return [];
    return residents.filter(
      (r) => r.lifecycleStatus === 'active' && r.roomNumber === selectedRoom.roomNumber
    );
  }, [residents, selectedRoom]);

  const handleRoomChange = (nextId) => {
    setRoomId(nextId);
    const rm = rooms.find((r) => r.id === nextId);
    setPrevReading(String(rm?.lastMeterReading || 0));
    setCurrReading('');
    setErr('');
  };

  const units = Math.max(0, (Number(currReading) || 0) - (Number(prevReading) || 0));
  const totalBill = Math.round(units * (Number(unitRate) || 9));
  const perHead = activeRoommates.length > 0 ? Math.round(totalBill / activeRoommates.length) : 0;

  const handleSplitBill = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await recordRoomElectricityBilling({
        room: selectedRoom,
        roommates: activeRoommates,
        prevReading,
        currReading,
        unitRate,
        note,
      });
      setPrevReading(String(currReading));
      setCurrReading('');
      setNote('');
      onBilled(
        `Room ${selectedRoom.roomNumber}: ${res.units} units (₹${res.totalBill}) split across ${res.count} resident(s) → ₹${res.share} added per person!`
      );
    } catch (errorObj) {
      setErr(errorObj?.message || 'Unable to generate electricity split.');
    } finally {
      setBusy(false);
    }
  };

  const unpaidElecResidents = residents.filter(
    (r) => r.lifecycleStatus === 'active' && r.electricityDue > 0
  );

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              Room Meter Electricity Split Engine
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Enter current meter reading for any room — units &amp; bill split equally across active roommates automatically.
            </p>
          </div>
        </div>

        {err && <div className="lms-error">{err}</div>}

        <form onSubmit={handleSplitBill} className="lms-form-grid">
          <div className="lms-field">
            <label htmlFor="elec-room">Select Room *</label>
            <select
              id="elec-room"
              name="elecRoom"
              value={selectedRoom?.id || ''}
              onChange={(e) => handleRoomChange(e.target.value)}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.building ? `${r.building} · ` : ''}{r.displayLabel || `Room ${r.roomNumber}`} ({formatFloorLabel(r.floor)} · Last Meter: {r.lastMeterReading || 0})
                </option>
              ))}
            </select>
          </div>
          <div className="lms-field">
            <label htmlFor="elec-rate">Rate per Unit (₹)</label>
            <input
              id="elec-rate"
              name="elecRate"
              type="number"
              value={unitRate}
              onChange={(e) => setUnitRate(e.target.value)}
            />
          </div>
          <div className="lms-field">
            <label htmlFor="elec-prev">Previous Reading *</label>
            <input
              id="elec-prev"
              name="prevReading"
              type="number"
              required
              value={prevReading}
              onChange={(e) => setPrevReading(e.target.value)}
            />
          </div>
          <div className="lms-field">
            <label htmlFor="elec-curr">Current Reading *</label>
            <input
              id="elec-curr"
              name="currReading"
              type="number"
              required
              placeholder="Enter latest sub-meter reading"
              value={currReading}
              onChange={(e) => setCurrReading(e.target.value)}
            />
          </div>
          <div className="lms-field lms-form-full">
            <label htmlFor="elec-note">Billing Note (Optional)</label>
            <input
              id="elec-note"
              name="elecNote"
              type="text"
              placeholder="e.g. Monthly sub-meter cycle"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="lms-form-full lms-validity-banner" style={{ background: '#fefce8', borderColor: '#fde047' }}>
            <div>
              <strong>Active Roommates in Room {selectedRoom?.roomNumber}: {activeRoommates.length}</strong>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {activeRoommates.length > 0
                  ? activeRoommates.map((r) => `${r.name} (${r.bedLabel})`).join(', ')
                  : 'No active residents currently in this room'}
              </div>
            </div>
            <div style={{ fontWeight: 800, color: '#92400e' }}>
              {units} Units · Total ₹{totalBill} · Per Resident: ₹{perHead}
            </div>
          </div>

          <div className="lms-form-full">
            <button
              type="submit"
              className="lms-btn lms-btn-primary"
              style={{ background: 'var(--hostel-color)' }}
              disabled={busy || activeRoommates.length === 0}
            >
              <Zap size={15} /> {busy ? 'Applying Split...' : 'Generate Bill & Split to Roommates'}
            </button>
          </div>
        </form>
      </div>

      {unpaidElecResidents.length > 0 && (
        <div className="lms-card">
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, marginBottom: 12 }}>
            Pending Electricity Balances ({unpaidElecResidents.length})
          </h3>
          <div className="lms-table-wrap">
            <table className="lms-table">
              <thead>
                <tr>
                  <th>Resident</th>
                  <th>Room / Bed</th>
                  <th>Pending Electricity</th>
                  <th>Rent + Electricity</th>
                </tr>
              </thead>
              <tbody>
                {unpaidElecResidents.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong> ({r.regId})</td>
                    <td>{r.bedLabel || r.roomNumber}</td>
                    <td style={{ color: '#b45309', fontWeight: 700 }}>₹{r.electricityDue}</td>
                    <td><strong>₹{r.totalPayableNow}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Complaints & Gate Passes Sub-Panel ────────────────────────────────────────

function TicketsAndPassesPanel({ tickets, gatePasses, residents, onNotify }) {
  const [ticketFilter, setTicketFilter] = useState('all');
  const [newTkt, setNewTkt] = useState({
    regId: '',
    roomNumber: '',
    category: HOSTEL_TICKET_CATEGORIES[0],
    priority: 'medium',
    description: '',
  });

  const visibleTickets = tickets.filter((t) =>
    ticketFilter === 'all' ? true : t.status === ticketFilter
  );

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    try {
      await createAdminHostelTicket(newTkt);
      setNewTkt({
        regId: '',
        roomNumber: '',
        category: HOSTEL_TICKET_CATEGORIES[0],
        priority: 'medium',
        description: '',
      });
      onNotify('Maintenance ticket logged.');
    } catch (err) {
      onNotify(err?.message || 'Unable to create ticket.');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              <ShieldAlert size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Maintenance Tickets ({tickets.length})
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['all', 'open', 'resolved'].map((f) => (
              <button
                key={f}
                type="button"
                className={`lms-filter-pill ${ticketFilter === f ? 'active' : ''}`}
                onClick={() => setTicketFilter(f)}
              >
                {f === 'all' ? 'All' : f === 'open' ? 'Open' : 'Resolved'}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreateTicket} className="lms-form-grid" style={{ marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
          <div className="lms-field">
            <label htmlFor="adm-tkt-regid">Resident Reg ID / Name *</label>
            <input
              id="adm-tkt-regid"
              name="admTicketRegId"
              type="text"
              required
              placeholder="e.g. VH-2026-1024"
              value={newTkt.regId}
              onChange={(e) => setNewTkt((p) => ({ ...p, regId: e.target.value }))}
            />
          </div>
          <div className="lms-field">
            <label htmlFor="adm-tkt-room">Room Number *</label>
            <input
              id="adm-tkt-room"
              name="admTicketRoom"
              type="text"
              required
              placeholder="e.g. 102"
              value={newTkt.roomNumber}
              onChange={(e) => setNewTkt((p) => ({ ...p, roomNumber: e.target.value }))}
            />
          </div>
          <div className="lms-field">
            <label htmlFor="adm-tkt-cat">Category</label>
            <select
              id="adm-tkt-cat"
              name="admTicketCat"
              value={newTkt.category}
              onChange={(e) => setNewTkt((p) => ({ ...p, category: e.target.value }))}
            >
              {HOSTEL_TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="lms-field">
            <label htmlFor="adm-tkt-desc">Issue Details *</label>
            <input
              id="adm-tkt-desc"
              name="admTicketDesc"
              type="text"
              required
              placeholder="Short description..."
              value={newTkt.description}
              onChange={(e) => setNewTkt((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="lms-form-full">
            <button type="submit" className="lms-btn lms-btn-primary lms-btn-sm" style={{ background: 'var(--hostel-color)' }}>
              + Log Maintenance Ticket
            </button>
          </div>
        </form>

        {visibleTickets.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No tickets in this queue.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {visibleTickets.map((t) => (
              <div key={t.id} className="lms-reminder-row">
                <div>
                  <strong>Room {t.roomNumber} · {t.category}</strong> ({t.regId}){' '}
                  <span className={`lms-badge ${t.status === 'resolved' ? 'lms-badge-active' : 'lms-badge-overdue'}`}>
                    {t.status} · {t.priority}
                  </span>
                  <div style={{ fontSize: 13, marginTop: 4 }}>{t.description}</div>
                  {t.photo && (
                    <KycImage src={t.photo} alt="Ticket proof" style={{ height: 54, borderRadius: 6, marginTop: 6, display: 'block', objectFit: 'cover' }} />
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {t.status !== 'resolved' ? (
                    <button
                      type="button"
                      className="lms-btn lms-btn-green lms-btn-sm"
                      onClick={async () => {
                        await updateHostelTicketStatus(t.id, { status: 'resolved', resolutionNote: 'Resolved by Warden' });
                        onNotify(`Marked Room ${t.roomNumber} ticket resolved.`);
                      }}
                    >
                      <CheckCircle2 size={13} /> Mark Resolved
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="lms-btn lms-btn-outline lms-btn-sm"
                      onClick={async () => {
                        await updateHostelTicketStatus(t.id, { status: 'open' });
                        onNotify('Ticket reopened.');
                      }}
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Gate Passes */}
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              <ClipboardCheck size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Leave &amp; Gate Pass Requests ({gatePasses.length})
            </h2>
          </div>
        </div>

        <GatePassQuickForm residents={residents} onCreated={onNotify} />

        {gatePasses.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No gate pass requests yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {gatePasses.map((gp) => (
              <div key={gp.id} className="lms-reminder-row">
                <div>
                  <strong>{gp.regId} · Room {gp.roomNumber}</strong>{' '}
                  <span className={`lms-badge ${gp.status === 'approved' ? 'lms-badge-pending' : gp.status === 'returned' ? 'lms-badge-active' : 'lms-badge-expiring_soon'}`}>
                    {gp.status}
                  </span>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {gp.fromDate} → {gp.returnDate} · {gp.destination} ({gp.reason})
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {gp.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        className="lms-btn lms-btn-green lms-btn-sm"
                        onClick={async () => {
                          await updateHostelGatePassStatus(gp.id, { status: 'approved' });
                          onNotify(`Approved gate pass for ${gp.regId}.`);
                        }}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="lms-btn lms-btn-outline lms-btn-sm"
                        style={{ color: '#b91c1c' }}
                        onClick={async () => {
                          await updateHostelGatePassStatus(gp.id, { status: 'rejected' });
                          onNotify(`Rejected gate pass for ${gp.regId}.`);
                        }}
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {gp.status === 'approved' && (
                    <button
                      type="button"
                      className="lms-btn lms-btn-primary lms-btn-sm"
                      style={{ background: 'var(--hostel-color)' }}
                      onClick={async () => {
                        await updateHostelGatePassStatus(gp.id, { status: 'returned' });
                        onNotify(`Marked ${gp.regId} returned to hostel.`);
                      }}
                    >
                      Mark Returned
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function GatePassQuickForm({ residents, onCreated }) {
  const [regId, setRegId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [fromDate, setFromDate] = useState(getTodayISO());
  const [returnDate, setReturnDate] = useState(getTodayISO());
  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const matched = residents.find((r) => r.regId === regId);
    try {
      await createAdminHostelGatePass({
        regId,
        roomNumber: roomNumber || matched?.roomNumber || '101',
        fromDate,
        returnDate,
        destination,
        reason,
      });
      setRegId('');
      setRoomNumber('');
      setDestination('');
      setReason('');
      onCreated('Gate pass request added.');
    } catch (err) {
      onCreated(err?.message || 'Unable to log gate pass.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="lms-form-grid" style={{ marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
      <div className="lms-field">
        <label htmlFor="adm-gp-regid">Reg ID *</label>
        <input id="adm-gp-regid" name="admGpRegId" type="text" required placeholder="e.g. VH-2026-1024" value={regId} onChange={(e) => setRegId(e.target.value)} />
      </div>
      <div className="lms-field">
        <label htmlFor="adm-gp-room">Room No. *</label>
        <input id="adm-gp-room" name="admGpRoom" type="text" required placeholder="e.g. 102" value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} />
      </div>
      <div className="lms-field">
        <label htmlFor="adm-gp-from">From Date</label>
        <input id="adm-gp-from" name="admGpFrom" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
      </div>
      <div className="lms-field">
        <label htmlFor="adm-gp-to">Return Date</label>
        <input id="adm-gp-to" name="admGpTo" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
      </div>
      <div className="lms-field">
        <label htmlFor="adm-gp-dest">Destination *</label>
        <input id="adm-gp-dest" name="admGpDest" type="text" required placeholder="City / Home" value={destination} onChange={(e) => setDestination(e.target.value)} />
      </div>
      <div className="lms-field">
        <label htmlFor="adm-gp-reason">Reason *</label>
        <input id="adm-gp-reason" name="admGpReason" type="text" required placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <div className="lms-form-full">
        <button type="submit" className="lms-btn lms-btn-primary lms-btn-sm" style={{ background: 'var(--hostel-color)' }}>
          + Issue Gate Pass
        </button>
      </div>
    </form>
  );
}

// ── Accounts, Expenses & P&L Sub-Panel ────────────────────────────────────────

function AccountsPanel({ expenses, residents, metrics, onNotify }) {
  const [category, setCategory] = useState(HOSTEL_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [mode, setMode] = useState('UPI / Bank');
  const [note, setNote] = useState('');

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return;
    await addHostelExpense({ category, amount, date, mode, note });
    setAmount('');
    setNote('');
    onNotify('Hostel expense logged!');
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              Monthly Profit &amp; Loss + Expenses Ledger
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="lms-btn lms-btn-outline lms-btn-sm" onClick={() => exportHostelResidentsToCSV(residents)}>
              <Download size={13} /> Residents CSV
            </button>
            <button type="button" className="lms-btn lms-btn-outline lms-btn-sm" onClick={() => exportHostelLedgerToCSV(expenses)}>
              <Download size={13} /> Expenses CSV
            </button>
          </div>
        </div>

        <div className="lms-kpi-grid" style={{ marginBottom: 16 }}>
          <div className="lms-kpi-card">
            <div className="lms-kpi-label">This Month Collection</div>
            <div className="lms-kpi-num" style={{ color: '#16a34a' }}>₹{metrics.monthlyCollection.toLocaleString('en-IN')}</div>
            <div className="lms-kpi-sub">UPI ₹{metrics.monthlyUpiCollection} · Cash ₹{metrics.monthlyCashCollection}</div>
          </div>
          <div className="lms-kpi-card">
            <div className="lms-kpi-label">This Month Expenses</div>
            <div className="lms-kpi-num" style={{ color: '#dc2626' }}>₹{metrics.monthlyExpensesTotal.toLocaleString('en-IN')}</div>
            <div className="lms-kpi-sub">{expenses.length} entries</div>
          </div>
          <div className="lms-kpi-card">
            <div className="lms-kpi-label">Net Monthly Profit</div>
            <div className="lms-kpi-num" style={{ color: metrics.netMonthlyProfit >= 0 ? '#16a34a' : '#b91c1c' }}>
              ₹{metrics.netMonthlyProfit.toLocaleString('en-IN')}
            </div>
            <div className="lms-kpi-sub">Deposits held separately: ₹{metrics.totalSecurityDepositsHeld.toLocaleString('en-IN')}</div>
          </div>
        </div>

        <form onSubmit={handleAdd} className="lms-form-grid" style={{ marginBottom: 16 }}>
          <div className="lms-field">
            <label htmlFor="exp-cat">Expense Category</label>
            <select id="exp-cat" name="expCategory" value={category} onChange={(e) => setCategory(e.target.value)}>
              {HOSTEL_EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="lms-field">
            <label htmlFor="exp-amt">Amount (₹) *</label>
            <input id="exp-amt" name="expAmount" type="number" required placeholder="e.g. 12500" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="lms-field">
            <label htmlFor="exp-date">Date</label>
            <input id="exp-date" name="expDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="lms-field">
            <label htmlFor="exp-mode">Payment Mode</label>
            <select id="exp-mode" name="expMode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="UPI / Bank">UPI / Bank</option>
              <option value="Cash">Cash</option>
            </select>
          </div>
          <div className="lms-field lms-form-full">
            <label htmlFor="exp-note">Description / Vendor Note</label>
            <input id="exp-note" name="expNote" type="text" placeholder="e.g. Mess vegetables + ration vendor" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="lms-form-full">
            <button type="submit" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }}>
              <Plus size={15} /> Log Hostel Expense
            </button>
          </div>
        </form>

        {expenses.length > 0 && (
          <div className="lms-table-wrap">
            <table className="lms-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Note</th>
                  <th>Delete</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td>{formatDateDisplay(ex.date)}</td>
                    <td><strong>{ex.category}</strong></td>
                    <td style={{ color: '#b91c1c', fontWeight: 700 }}>₹{Number(ex.amount).toLocaleString('en-IN')}</td>
                    <td>{ex.mode}</td>
                    <td>{ex.note || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="lms-btn lms-btn-outline lms-btn-sm"
                        style={{ color: '#b91c1c' }}
                        onClick={async () => {
                          await deleteHostelExpense(ex.id);
                          onNotify('Expense entry deleted.');
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Hostel Settings Sub-Panel ─────────────────────────────────────────────────

function HostelSettingsPanel({ settings, onSaved }) {
  const [hostelName, setHostelName] = useState(settings.hostelName || 'Vidya Boys Hostel');
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber || '919999993069');
  const [upiId, setUpiId] = useState(settings.upiId || '9999893075@ptyes');
  const [upiPayeeName, setUpiPayeeName] = useState(settings.upiPayeeName || 'Vidya Boys Hostel');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(settings.qrCodeDataUrl || '');
  const [singleRate, setSingleRate] = useState(String(settings.roomRates?.single || 8499));
  const [doubleRate, setDoubleRate] = useState(String(settings.roomRates?.double || 7999));
  const [tripleRate, setTripleRate] = useState(String(settings.roomRates?.triple || 6999));
  const [coolerRate, setCoolerRate] = useState(String(settings.coolingRates?.cooler || 500));
  const [acRate, setAcRate] = useState(String(settings.coolingRates?.ac || 1500));
  const [roomOnlyDiscount, setRoomOnlyDiscount] = useState(String(settings.roomOnlyDiscount ?? 2000));
  const [defaultSecurityDeposit, setDefaultSecurityDeposit] = useState(String(settings.defaultSecurityDeposit ?? 3000));
  const [electricityUnitRate, setElectricityUnitRate] = useState(String(settings.electricityUnitRate ?? 9));
  const [reminderDaysBefore, setReminderDaysBefore] = useState(String(settings.reminderDaysBefore ?? 3));
  const [escalateGuardianAfterDays, setEscalateGuardianAfterDays] = useState(String(settings.escalateGuardianAfterDays ?? 3));
  const [autoDispatchOnOpen, setAutoDispatchOnOpen] = useState(Boolean(settings.autoDispatchOnOpen));
  const [whatsappAutoMode, setWhatsappAutoMode] = useState(settings.whatsappAutoMode || 'manual_link');
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState(settings.whatsappPhoneNumberId || '');
  const [whatsappAccessToken, setWhatsappAccessToken] = useState(settings.whatsappAccessToken || '');
  const [whatsappWebhookUrl, setWhatsappWebhookUrl] = useState(settings.whatsappWebhookUrl || '');
  const [reminderTemplate, setReminderTemplate] = useState(settings.reminderTemplate || '');
  const [guardianTemplate, setGuardianTemplate] = useState(settings.guardianTemplate || '');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const resized = await compressImageFile(file, { maxDim: 500, quality: 0.9, mimeType: 'image/png' });
    setQrCodeDataUrl(resized);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateHostelSettings({
        hostelName: hostelName.trim() || 'Vidya Boys Hostel',
        whatsappNumber: whatsappNumber.replace(/\D/g, ''),
        upiId: upiId.trim(),
        upiPayeeName: upiPayeeName.trim() || 'Vidya Boys Hostel',
        qrCodeDataUrl,
        roomRates: {
          single: Number(singleRate) || 8499,
          double: Number(doubleRate) || 7999,
          triple: Number(tripleRate) || 6999,
        },
        coolingRates: {
          none: 0,
          cooler: Number(coolerRate) || 500,
          ac: Number(acRate) || 1500,
        },
        roomOnlyDiscount: Number(roomOnlyDiscount) || 0,
        defaultSecurityDeposit: Number(defaultSecurityDeposit) || 0,
        electricityUnitRate: Number(electricityUnitRate) || 9,
        reminderDaysBefore: Math.max(1, Number(reminderDaysBefore) || 3),
        escalateGuardianAfterDays: Math.max(1, Number(escalateGuardianAfterDays) || 3),
        autoDispatchOnOpen,
        whatsappAutoMode,
        whatsappPhoneNumberId: whatsappPhoneNumberId.trim(),
        whatsappAccessToken: whatsappAccessToken.trim(),
        whatsappWebhookUrl: whatsappWebhookUrl.trim(),
        reminderTemplate,
        guardianTemplate,
      });
      onSaved('Vidya Boys Hostel settings saved!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="lms-card">
      <div className="lms-card-header">
        <div>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
            Hostel Rates, Automation &amp; Payment Settings
          </h2>
        </div>
      </div>

      <div className="lms-form-grid">
        <div className="lms-field">
          <label htmlFor="set-h-name">Hostel Name</label>
          <input id="set-h-name" name="hostelName" type="text" value={hostelName} onChange={(e) => setHostelName(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-wa">Warden WhatsApp (with 91)</label>
          <input id="set-h-wa" name="wardenWa" type="text" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-upi">Hostel UPI ID</label>
          <input id="set-h-upi" name="hostelUpi" type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-payee">UPI Payee Name</label>
          <input id="set-h-payee" name="hostelPayee" type="text" value={upiPayeeName} onChange={(e) => setUpiPayeeName(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-single">Single Room Rent (₹)</label>
          <input id="set-h-single" name="singleRate" type="number" value={singleRate} onChange={(e) => setSingleRate(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-double">Double Room Rent (₹)</label>
          <input id="set-h-double" name="doubleRate" type="number" value={doubleRate} onChange={(e) => setDoubleRate(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-triple">Triple Room Rent (₹)</label>
          <input id="set-h-triple" name="tripleRate" type="number" value={tripleRate} onChange={(e) => setTripleRate(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-dep">Default Security Deposit (₹)</label>
          <input id="set-h-dep" name="securityDeposit" type="number" value={defaultSecurityDeposit} onChange={(e) => setDefaultSecurityDeposit(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-cooler">Cooler Add-on (₹/mo)</label>
          <input id="set-h-cooler" name="coolerRate" type="number" value={coolerRate} onChange={(e) => setCoolerRate(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-ac">AC Add-on (₹/mo)</label>
          <input id="set-h-ac" name="acRate" type="number" value={acRate} onChange={(e) => setAcRate(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-roomonly">Room-Only Mess Discount (₹)</label>
          <input id="set-h-roomonly" name="roomOnlyDiscount" type="number" value={roomOnlyDiscount} onChange={(e) => setRoomOnlyDiscount(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-elec">Electricity Rate (₹/Unit)</label>
          <input id="set-h-elec" name="elecRate" type="number" value={electricityUnitRate} onChange={(e) => setElectricityUnitRate(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-remdays">Reminder Window (Days Before Due)</label>
          <input id="set-h-remdays" name="remDays" type="number" value={reminderDaysBefore} onChange={(e) => setReminderDaysBefore(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-esc">Escalate to Parent After (Overdue Days)</label>
          <input id="set-h-esc" name="escDays" type="number" value={escalateGuardianAfterDays} onChange={(e) => setEscalateGuardianAfterDays(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-mode">WhatsApp Dispatch Mode</label>
          <select id="set-h-mode" name="waMode" value={whatsappAutoMode} onChange={(e) => setWhatsappAutoMode(e.target.value)}>
            <option value="manual_link">Manual / 1-Click WhatsApp Link</option>
            <option value="meta_cloud_api">Automatic (Meta WhatsApp Cloud API)</option>
            <option value="webhook_api">Automatic (Custom Webhook API)</option>
          </select>
        </div>
        <div className="lms-field" style={{ display: 'flex', alignItems: 'center', paddingTop: 22 }}>
          <label htmlFor="set-h-auto" className="lms-checkbox-row" style={{ marginBottom: 0 }}>
            <input id="set-h-auto" name="autoDispatch" type="checkbox" checked={autoDispatchOnOpen} onChange={(e) => setAutoDispatchOnOpen(e.target.checked)} />
            <span>Auto-dispatch due reminders when dashboard opens</span>
          </label>
        </div>

        <div className="lms-field">
          <label htmlFor="set-h-phoneid">Meta Phone Number ID (Saved in secrets)</label>
          <input id="set-h-phoneid" name="metaPhoneId" type="text" value={whatsappPhoneNumberId} onChange={(e) => setWhatsappPhoneNumberId(e.target.value)} />
        </div>
        <div className="lms-field">
          <label htmlFor="set-h-token">API / Webhook Bearer Token (Saved in secrets)</label>
          <input id="set-h-token" name="waToken" type="password" value={whatsappAccessToken} onChange={(e) => setWhatsappAccessToken(e.target.value)} />
        </div>
        <div className="lms-field lms-form-full">
          <label htmlFor="set-h-webhook">Custom Webhook URL (Optional)</label>
          <input id="set-h-webhook" name="waWebhook" type="url" value={whatsappWebhookUrl} onChange={(e) => setWhatsappWebhookUrl(e.target.value)} />
        </div>
        <div className="lms-field lms-form-full">
          <label htmlFor="set-h-qr">Backup Static QR Image (Optional)</label>
          <input id="set-h-qr" name="hostelQrFile" type="file" accept="image/*" onChange={handleQrUpload} />
        </div>
        <div className="lms-field lms-form-full">
          <label htmlFor="set-h-tpl">Student Reminder WhatsApp Template</label>
          <textarea id="set-h-tpl" name="studentTpl" rows={4} value={reminderTemplate} onChange={(e) => setReminderTemplate(e.target.value)} />
        </div>
        <div className="lms-field lms-form-full">
          <label htmlFor="set-h-gtpl">Parent / Guardian Escalation Template</label>
          <textarea id="set-h-gtpl" name="guardianTpl" rows={4} value={guardianTemplate} onChange={(e) => setGuardianTemplate(e.target.value)} />
        </div>
      </div>

      <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="submit" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }} disabled={saving}>
          {saving ? 'Saving...' : 'Save All Hostel Settings'}
        </button>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            id="set-h-newpw"
            name="newAdminPw"
            type="password"
            placeholder="New Admin Password (min 6 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }}
          />
          <button
            type="button"
            className="lms-btn lms-btn-outline lms-btn-sm"
            onClick={async () => {
              try {
                await changeLibraryAdminPassword(newPassword);
                setNewPassword('');
                setPwMsg('Password updated!');
              } catch (err) {
                setPwMsg(err?.message || 'Error updating password.');
              }
            }}
          >
            Update Login Password
          </button>
          {pwMsg && <span style={{ fontSize: 12, fontWeight: 600 }}>{pwMsg}</span>}
        </div>
      </div>
    </form>
  );
}

// ── Modals (Resident Action, Room Editor, Receipt, KYC Docs) ──────────────────

function ResidentActionModal({ modal, settings, rooms, occupiedBedMap, onClose, onDone }) {
  const { type, resident, presetRoom, presetBed, presetRoomType, presetCooling } = modal;
  const isWalkIn = type === 'walkin';
  const isApprove = type === 'approve';
  const isRent = type === 'rent';
  const isEdit = type === 'edit';
  const isCheckout = type === 'checkout';
  const isRejoin = type === 'rejoin';

  const [name, setName] = useState(resident?.name || '');
  const [phone, setPhone] = useState(resident?.phone || '');
  const [guardianName, setGuardianName] = useState(resident?.guardianName || '');
  const [guardianPhone, setGuardianPhone] = useState(resident?.guardianPhone || '');
  const [college, setCollege] = useState(resident?.college || '');
  const [roomType, setRoomType] = useState(presetRoomType || resident?.roomType || 'double');
  const [coolingType, setCoolingType] = useState(presetCooling || resident?.coolingType || 'none');
  const [messIncluded, setMessIncluded] = useState(resident ? resident.messIncluded !== false : true);
  const [bedLabel, setBedLabel] = useState(
    presetBed || (isRejoin ? resident?.previousBedLabel || '' : resident?.bedLabel || '')
  );
  const [roomNumber, setRoomNumber] = useState(
    presetRoom || (isRejoin ? resident?.previousRoomNumber || '' : resident?.roomNumber || '')
  );
  const [joinDate, setJoinDate] = useState(resident?.joinDate || getTodayISO());
  const defaultRent = getRoomMonthlyBaseRent(settings, roomType, coolingType, messIncluded);
  const [customRent, setCustomRent] = useState(
    String(
      isApprove && resident?.isSecurityFlagged
        ? resident.expectedMonthlyRent
        : resident?.monthlyRent || defaultRent
    )
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    String(
      isApprove && resident?.isSecurityFlagged
        ? resident.expectedSecurityDeposit
        : resident?.securityDeposit ?? settings.defaultSecurityDeposit
    )
  );
  const [amountPaid, setAmountPaid] = useState(
    isRent
      ? String(resident?.pendingRenewalAmount || resident?.totalPayableNow || defaultRent)
      : isApprove
        ? String(
            (resident?.isSecurityFlagged ? resident.expectedMonthlyRent : resident?.monthlyRent || defaultRent) +
              (resident?.isSecurityFlagged ? resident.expectedSecurityDeposit : resident?.securityDeposit || 0)
          )
        : String(defaultRent + Number(settings.defaultSecurityDeposit || 0))
  );
  const [clearElectricity, setClearElectricity] = useState(true);
  const [paymentMode, setPaymentMode] = useState(
    resident?.pendingRenewalUtr ? 'QR / UPI' : resident?.paymentMode || 'Cash / Counter'
  );
  const [utr, setUtr] = useState(resident?.pendingRenewalUtr || resident?.utr || '');
  const [deductions, setDeductions] = useState('0');
  const [refundAmount, setRefundAmount] = useState(
    String(Math.max(0, (Number(resident?.securityDeposit) || 0) - (Number(resident?.electricityDue) || 0)))
  );
  const [notes, setNotes] = useState(resident?.notes || '');
  const [studentPhoto, setStudentPhoto] = useState(resident?.studentPhoto || '');
  const [aadhaarFrontPhoto, setAadhaarFrontPhoto] = useState(resident?.aadhaarFrontPhoto || '');
  const [aadhaarBackPhoto, setAadhaarBackPhoto] = useState(resident?.aadhaarBackPhoto || '');
  const [guardianIdPhoto, setGuardianIdPhoto] = useState(resident?.guardianIdPhoto || '');
  const [kycPreviews, setKycPreviews] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const allFreeBeds = useMemo(() => {
    const out = [];
    for (const r of rooms) {
      if (r.status === 'maintenance') continue;
      const beds = Array.isArray(r.bedLabels) ? r.bedLabels : buildRoomBedLabels(r.roomNumber, r.roomType);
      for (const b of beds) {
        const occ = occupiedBedMap[b];
        if (!occ || occ.id === resident?.id) {
          out.push({
            bed: b,
            building: r.building || 'PG 1',
            floor: normalizeFloorNumber(r.floor, 0),
            roomNumber: r.roomNumber,
            roomType: r.roomType,
            coolingType: r.coolingType,
          });
        }
      }
    }
    return out;
  }, [rooms, occupiedBedMap, resident]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (isWalkIn) {
        await createWalkInResident({
          name,
          phone,
          guardianName,
          guardianPhone,
          college,
          roomType,
          coolingType,
          messIncluded,
          roomNumber,
          bedLabel,
          joinDate,
          customRent,
          securityDeposit,
          amountPaid,
          paymentMode,
          utr,
          notes,
          studentPhoto,
          aadhaarFrontPhoto,
          aadhaarBackPhoto,
          guardianIdPhoto,
        });
        onDone(`Walk-in resident ${name} admitted to ${bedLabel || 'Hostel'}!`);
      } else if (isApprove) {
        await approveHostelAdmission(resident.id, {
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
        });
        onDone(`Approved ${resident.name} on bed ${bedLabel || 'Reception'}!`);
      } else if (isRent) {
        await collectHostelRentAndRenew(resident.id, {
          customRent,
          clearElectricity,
          amountPaid,
          paymentMode,
          note: notes,
        });
        onDone(`Collected rent ₹${amountPaid} from ${resident.name} & extended cycle!`);
      } else if (isCheckout) {
        await checkoutHostelResident(resident.id, {
          deductions,
          refundAmount,
          note: notes,
        });
        onDone(`Checked out ${resident.name}; bed vacated & deposit settled.`);
      } else if (isRejoin) {
        await rejoinHostelResident(resident.id, {
          roomNumber,
          bedLabel,
          roomType,
          monthlyRent: customRent,
          securityDeposit,
          amountPaid,
          paymentMode,
        });
        onDone(`Rejoined ${resident.name} to ${bedLabel}!`);
      } else if (isEdit) {
        await updateHostelResident(resident.id, {
          name,
          phone,
          guardianName,
          guardianPhone,
          college,
          roomType,
          coolingType,
          messIncluded,
          roomNumber,
          bedLabel,
          monthlyRent: Number(customRent) || resident.monthlyRent,
          securityDeposit: Number(securityDeposit) || 0,
          notes,
          studentPhoto,
          aadhaarFrontPhoto,
          aadhaarBackPhoto,
          guardianIdPhoto,
        });
        onDone(`Updated resident record for ${name}.`);
      }
    } catch (errorObj) {
      setErr(errorObj?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div className="lms-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lms-modal-head">
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
            {isWalkIn && 'Add Walk-in Hostel Resident'}
            {isApprove && `Verify & Approve ${resident?.name}`}
            {isRent && `Collect Rent & Dues — ${resident?.name}`}
            {isCheckout && `Checkout & Deposit Settlement — ${resident?.name}`}
            {isRejoin && `Rejoin Resident — ${resident?.name}`}
            {isEdit && `Edit Resident — ${resident?.name}`}
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="lms-modal-body">
          {err && <div className="lms-error">{err}</div>}
          {isApprove && resident?.isSecurityFlagged && (
            <div className="lms-error" style={{ background: '#fef2f2', color: '#991b1b' }}>
              ⚠ Security Alert: Submitted fees mismatched official hostel rates. Defaulted below to verified rent ₹
              {resident.expectedMonthlyRent} + deposit ₹{resident.expectedSecurityDeposit}.
            </div>
          )}

          {isCheckout ? (
            <div className="lms-form-grid">
              <div className="lms-field">
                <label htmlFor="chk-dep">Security Deposit Held (₹)</label>
                <input id="chk-dep" name="chkDep" type="number" disabled value={resident?.securityDeposit || 0} />
              </div>
              <div className="lms-field">
                <label htmlFor="chk-elec">Unpaid Electricity Due (₹)</label>
                <input id="chk-elec" name="chkElec" type="number" disabled value={resident?.electricityDue || 0} />
              </div>
              <div className="lms-field">
                <label htmlFor="chk-ded">Damage / Cleaning Deduction (₹)</label>
                <input
                  id="chk-ded"
                  name="chkDed"
                  type="number"
                  value={deductions}
                  onChange={(e) => {
                    const d = Math.max(0, Number(e.target.value) || 0);
                    setDeductions(e.target.value);
                    setRefundAmount(
                      String(Math.max(0, (resident?.securityDeposit || 0) - d - (resident?.electricityDue || 0)))
                    );
                  }}
                />
              </div>
              <div className="lms-field">
                <label htmlFor="chk-ref">Final Deposit Refund Amount (₹)</label>
                <input id="chk-ref" name="chkRef" type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
              </div>
              <div className="lms-field lms-form-full">
                <label htmlFor="chk-note">Checkout Note</label>
                <input id="chk-note" name="chkNote" type="text" placeholder="Room inspection / key returned..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
          ) : (
            <div className="lms-form-grid">
              {(isWalkIn || isEdit) && (
                <>
                  <div className="lms-field">
                    <label htmlFor="m-name">Student Name *</label>
                    <input id="m-name" name="mName" type="text" required value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="lms-field">
                    <label htmlFor="m-phone">Student Phone *</label>
                    <input id="m-phone" name="mPhone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div className="lms-field">
                    <label htmlFor="m-gname">Guardian Name *</label>
                    <input id="m-gname" name="mGName" type="text" required value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
                  </div>
                  <div className="lms-field">
                    <label htmlFor="m-gphone">Guardian Phone *</label>
                    <input id="m-gphone" name="mGPhone" type="tel" required value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
                  </div>
                  <div className="lms-field lms-form-full">
                    <label htmlFor="m-college">College / Course</label>
                    <input id="m-college" name="mCollege" type="text" value={college} onChange={(e) => setCollege(e.target.value)} />
                  </div>
                </>
              )}

              {!isRent && (
                <>
                  <div className="lms-field">
                    <label htmlFor="m-bed">Assign Bed</label>
                    <select
                      id="m-bed"
                      name="mBed"
                      value={bedLabel}
                      onChange={(e) => {
                        const chosen = allFreeBeds.find((b) => b.bed === e.target.value);
                        setBedLabel(e.target.value);
                        if (chosen) {
                          setRoomNumber(chosen.roomNumber);
                          setRoomType(chosen.roomType);
                          setCoolingType(chosen.coolingType);
                        }
                      }}
                    >
                      <option value="">-- Select Available Bed --</option>
                      {allFreeBeds.map((b) => (
                        <option key={b.bed} value={b.bed}>
                          Bed {b.bed} ({b.building ? `${b.building} · ` : ''}{formatFloorLabel(b.floor)} · {b.roomType})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lms-field">
                    <label htmlFor="m-rtype">Room Type</label>
                    <select id="m-rtype" name="mRType" value={roomType} onChange={(e) => setRoomType(e.target.value)}>
                      {Object.values(ROOM_TYPES).map((rt) => (
                        <option key={rt.id} value={rt.id}>{rt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="lms-field">
                    <label htmlFor="m-cooling">Cooling</label>
                    <select id="m-cooling" name="mCooling" value={coolingType} onChange={(e) => setCoolingType(e.target.value)}>
                      {Object.values(COOLING_OPTIONS).map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="lms-field" style={{ display: 'flex', alignItems: 'center', paddingTop: 22 }}>
                    <label htmlFor="m-mess" className="lms-checkbox-row" style={{ marginBottom: 0 }}>
                      <input id="m-mess" name="mMess" type="checkbox" checked={messIncluded} onChange={(e) => setMessIncluded(e.target.checked)} />
                      <span>Mess Included</span>
                    </label>
                  </div>
                </>
              )}

              <div className="lms-field">
                <label htmlFor="m-rent">Monthly Rent (₹)</label>
                <input id="m-rent" name="mRent" type="number" value={customRent} onChange={(e) => setCustomRent(e.target.value)} />
              </div>

              {(isWalkIn || isApprove || isEdit || isRejoin) && (
                <div className="lms-field">
                  <label htmlFor="m-dep">Security Deposit (₹)</label>
                  <input id="m-dep" name="mDep" type="number" value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} />
                </div>
              )}

              {(isWalkIn || isApprove || isRent || isRejoin) && (
                <>
                  <div className="lms-field">
                    <label htmlFor="m-paid">Amount Received Now (₹)</label>
                    <input id="m-paid" name="mPaid" type="number" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
                  </div>
                  <div className="lms-field">
                    <label htmlFor="m-mode">Payment Mode</label>
                    <select id="m-mode" name="mMode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                      <option value="Cash / Counter">Cash / Counter</option>
                      <option value="QR / UPI">QR / UPI</option>
                    </select>
                  </div>
                  <div className="lms-field">
                    <label htmlFor="m-utr">UTR / Ref (Optional)</label>
                    <input id="m-utr" name="mUtr" type="text" value={utr} onChange={(e) => setUtr(e.target.value)} />
                  </div>
                </>
              )}

              {(isWalkIn || isApprove) && (
                <div className="lms-field">
                  <label htmlFor="m-jdate">Join Date</label>
                  <input id="m-jdate" name="mJDate" type="date" value={joinDate} onChange={(e) => setJoinDate(e.target.value)} />
                </div>
              )}

              {isRent && (resident?.electricityDue || 0) > 0 && (
                <div className="lms-field lms-form-full">
                  <label htmlFor="m-clearelec" className="lms-checkbox-row">
                    <input id="m-clearelec" name="mClearElec" type="checkbox" checked={clearElectricity} onChange={(e) => setClearElectricity(e.target.checked)} />
                    <span>Clear unpaid electricity balance (₹{resident.electricityDue}) in this collection</span>
                  </label>
                </div>
              )}

              {(isWalkIn || isEdit || isApprove) && (
                <div className="lms-form-full">
                  <StudentKycUploadGrid
                    slots={HOSTEL_KYC_PHOTO_SLOTS}
                    scope="hostel"
                    idPrefix="hms-adm-kyc"
                    accentColor="var(--hostel-color)"
                    compact
                    title="Resident Photo, Aadhaar & Guardian ID"
                    values={{ studentPhoto, aadhaarFrontPhoto, aadhaarBackPhoto, guardianIdPhoto }}
                    previews={kycPreviews}
                    onChangeField={(field, storedUrl, previewUrl) => {
                      if (field === 'studentPhoto') setStudentPhoto(storedUrl);
                      if (field === 'aadhaarFrontPhoto') setAadhaarFrontPhoto(storedUrl);
                      if (field === 'aadhaarBackPhoto') setAadhaarBackPhoto(storedUrl);
                      if (field === 'guardianIdPhoto') setGuardianIdPhoto(storedUrl);
                      setKycPreviews((p) => ({ ...p, [field]: previewUrl || '' }));
                    }}
                    onError={setErr}
                  />
                </div>
              )}

              <div className="lms-field lms-form-full">
                <label htmlFor="m-notes">Notes (Optional)</label>
                <input id="m-notes" name="mNotes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" className="lms-btn lms-btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }} disabled={busy}>
              {busy ? 'Saving...' : 'Confirm & Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function HostelRoomModal({ roomModal, onClose, onDone }) {
  const rm = roomModal.room;
  const [building, setBuilding] = useState(rm?.building || 'PG 1');
  const [floor, setFloor] = useState(String(rm ? normalizeFloorNumber(rm.floor, 0) : 1));
  const [roomNumber, setRoomNumber] = useState(rm?.roomNumber || '');
  const [displayLabel, setDisplayLabel] = useState(rm?.displayLabel || '');
  const [unitLabel, setUnitLabel] = useState(rm?.unitLabel || '');
  const [hasBalcony, setHasBalcony] = useState(Boolean(rm?.hasBalcony));
  const [roomType, setRoomType] = useState(rm?.roomType || 'double');
  const [coolingType, setCoolingType] = useState(rm?.coolingType || 'none');
  const [status, setStatus] = useState(rm?.status || 'available');
  const [lastMeterReading, setLastMeterReading] = useState(String(rm?.lastMeterReading || 0));
  const [err, setErr] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await saveHostelRoom({
        id: rm?.id,
        building,
        floor: normalizeFloorNumber(floor, 0),
        roomNumber,
        displayLabel: displayLabel.trim() || `Room ${roomNumber}`,
        unitLabel: unitLabel.trim(),
        hasBalcony,
        roomType,
        coolingType,
        status,
        lastMeterReading: Number(lastMeterReading) || 0,
      });
      onDone(`Saved ${building} ${displayLabel.trim() || `Room ${roomNumber}`}!`);
    } catch (errorObj) {
      setErr(errorObj?.message || 'Unable to save room.');
    }
  };

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div className="lms-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="lms-modal-head">
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
            {rm ? `Edit ${rm.building || 'PG 1'} ${rm.displayLabel || `Room ${rm.roomNumber}`}` : 'Add Hostel Room'}
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSave} className="lms-modal-body">
          {err && <div className="lms-error">{err}</div>}
          <div className="lms-form-grid">
            <div className="lms-field">
              <label htmlFor="rm-building">PG Building *</label>
              <select id="rm-building" name="rmBuilding" value={building} onChange={(e) => setBuilding(e.target.value)}>
                {HOSTEL_BUILDINGS.map((pg) => (
                  <option key={pg} value={pg}>{pg}</option>
                ))}
              </select>
            </div>
            <div className="lms-field">
              <label htmlFor="rm-floor">Floor (0 = Ground) *</label>
              <input id="rm-floor" name="rmFloor" type="number" min={0} required value={floor} onChange={(e) => setFloor(e.target.value)} />
            </div>
            <div className="lms-field">
              <label htmlFor="rm-num">Room Code / ID *</label>
              <input id="rm-num" name="rmNum" type="text" required placeholder="e.g. PG1-101" value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} />
            </div>
            <div className="lms-field">
              <label htmlFor="rm-label">Display Name</label>
              <input id="rm-label" name="rmLabel" type="text" placeholder="e.g. Room 101 / Flat 1 · Room 1" value={displayLabel} onChange={(e) => setDisplayLabel(e.target.value)} />
            </div>
            <div className="lms-field">
              <label htmlFor="rm-unit">Flat Label (Optional)</label>
              <input id="rm-unit" name="rmUnit" type="text" placeholder="e.g. Flat 1" value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)} />
            </div>
            <div className="lms-field">
              <label htmlFor="rm-type">Sharing Type</label>
              <select id="rm-type" name="rmType" value={roomType} onChange={(e) => setRoomType(e.target.value)}>
                {Object.values(ROOM_TYPES).map((rt) => <option key={rt.id} value={rt.id}>{rt.label} ({rt.beds} beds)</option>)}
              </select>
            </div>
            <div className="lms-field">
              <label htmlFor="rm-cool">Cooling Facility</label>
              <select id="rm-cool" name="rmCool" value={coolingType} onChange={(e) => setCoolingType(e.target.value)}>
                {Object.values(COOLING_OPTIONS).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div className="lms-field">
              <label htmlFor="rm-status">Room Status</label>
              <select id="rm-status" name="rmStatus" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="available">Available / Operational</option>
                <option value="maintenance">Maintenance Hold</option>
              </select>
            </div>
            <div className="lms-field">
              <label htmlFor="rm-meter">Last Meter Reading</label>
              <input id="rm-meter" name="rmMeter" type="number" value={lastMeterReading} onChange={(e) => setLastMeterReading(e.target.value)} />
            </div>
            <div className="lms-field" style={{ display: 'flex', alignItems: 'center', paddingTop: 22 }}>
              <label htmlFor="rm-balcony" className="lms-checkbox-row" style={{ marginBottom: 0 }}>
                <input id="rm-balcony" name="rmBalcony" type="checkbox" checked={hasBalcony} onChange={(e) => setHasBalcony(e.target.checked)} />
                <span>Balcony Attached</span>
              </label>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
            {rm ? (
              <button
                type="button"
                className="lms-btn lms-btn-outline lms-btn-sm"
                style={{ color: '#b91c1c' }}
                onClick={async () => {
                  await deleteHostelRoom(rm.id);
                  onDone(`Deleted Room ${rm.roomNumber}`);
                }}
              >
                Delete Room
              </button>
            ) : <span />}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="lms-btn lms-btn-outline" onClick={onClose}>Cancel</button>
              <button type="submit" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }}>Save Room</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function HostelReceiptModal({ resident, settings, onClose }) {
  const lastPay = Array.isArray(resident.payments) && resident.payments.length > 0
    ? resident.payments[resident.payments.length - 1]
    : null;

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div className="lms-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="lms-modal-head">
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>Digital Hostel Fee Receipt</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>
        <div className="lms-modal-body">
          <div style={{ border: '1.5px solid #bfdbfe', borderRadius: 12, padding: 18, background: '#f8fafc' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border)', paddingBottom: 12, marginBottom: 12 }}>
              <VidyaLogo size={42} variant="circle" />
              <div>
                <strong>{settings.hostelName}</strong>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{settings.address}</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13 }}>
              <div><strong>Reg ID:</strong> {resident.regId}</div>
              <div><strong>Date:</strong> {lastPay ? formatDateDisplay(lastPay.date) : formatDateDisplay(getTodayISO())}</div>
              <div><strong>Resident:</strong> {resident.name}</div>
              <div><strong>Room / Bed:</strong> {resident.bedLabel || resident.roomNumber || 'Counter'}</div>
              <div><strong>Monthly Rent:</strong> ₹{resident.monthlyRent}</div>
              <div><strong>Security Deposit:</strong> ₹{resident.securityDeposit}</div>
              <div><strong>Last Payment:</strong> {lastPay ? `₹${lastPay.amount} (${lastPay.mode})` : 'Pending'}</div>
              <div><strong>Next Due:</strong> {resident.formattedDueDate}</div>
            </div>
            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
              Total Lifetime Paid: <strong>₹{resident.totalPaid.toLocaleString('en-IN')}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <button type="button" className="lms-btn lms-btn-outline" onClick={onClose}>Close</button>
            <button type="button" className="lms-btn lms-btn-primary" style={{ background: 'var(--hostel-color)' }} onClick={() => window.print()}>
              <Printer size={14} /> Print Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function HostelDocsModal({ resident, onClose }) {
  const items = [
    { label: 'Student Photo', src: resident.studentPhoto },
    { label: 'Aadhaar Front', src: resident.aadhaarFrontPhoto },
    { label: 'Aadhaar Back', src: resident.aadhaarBackPhoto },
    { label: 'Guardian / College ID', src: resident.guardianIdPhoto },
    { label: 'Admission Payment Proof', src: resident.paymentScreenshot },
    { label: 'Renewal Payment Proof', src: resident.pendingRenewalScreenshot },
  ].filter((x) => Boolean(x.src));

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div className="lms-modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div className="lms-modal-head">
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>KYC &amp; Payment Proofs — {resident.name}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>
        <div className="lms-modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            {items.map((item) => (
              <div key={item.label} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{item.label}</div>
                <KycImage src={item.src} alt={item.label} style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 6 }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
