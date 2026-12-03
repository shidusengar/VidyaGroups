import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  AlertTriangle,
  Armchair,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  IndianRupee,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import AdminDevicesCard from '../components/AdminDevicesCard';
import KycImage from '../components/KycImage';
import VidyaLogo from '../components/Logo';
import PaginationBar from '../components/PaginationBar';
import StudentKycUploadGrid from '../components/StudentKycUploadGrid';
import {
  ALLOWED_ADMIN_EMAIL,
  DEFAULT_LIBRARY_SETTINGS,
  LIBRARY_SHIFT_OPTIONS,
  LOCKER_FEE,
  addDaysISO,
  approveStudentRegistration,
  buildEmailMailtoUrl,
  buildWhatsAppUrl,
  changeLibraryAdminPassword,
  computeDashboardMetrics,
  createWalkInStudent,
  exportStudentsToCSV,
  findPlan,
  formatAuditDateTimeIST,
  formatDateDisplay,
  getLibraryAdminToken,
  getSeatLabels,
  getShiftPlanPrice,
  getTodayISO,
  markStudentAsLeft,
  recordReminderSent,
  registerAdminDeviceSession,
  rejoinLibraryStudent,
  removeStudentRecord,
  renewStudentSubscription,
  resetDemoData,
  resolveStudentQrImage,
  sendLibraryAdminPasswordReset,
  sendSmartWhatsAppReminder,
  signInLibraryAdmin,
  signOutLibraryAdmin,
  subscribeAdminSessions,
  subscribeLibraryAuth,
  subscribeLibraryStore,
  updateLibrarySettings,
  updateStudentDetails,
} from '../services/libraryStore';
import { compressImageFile, deleteRemoteBlobUrls } from '../utils/imageUpload';
import '../styles/library-lms.css';

const STATUS_META = {
  active: { label: 'Active', cls: 'lms-badge-active' },
  expiring_soon: { label: 'Expiring Soon', cls: 'lms-badge-expiring_soon' },
  overdue: { label: 'Fee Due', cls: 'lms-badge-overdue' },
  pending: { label: 'Pending', cls: 'lms-badge-pending' },
  left: { label: 'Left', cls: 'lms-badge-left' },
};

const FILTER_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'expiring_soon', label: 'Expiring Soon' },
  { id: 'overdue', label: 'Fee Due' },
  { id: 'pending', label: 'Pending' },
  { id: 'left', label: 'Left' },
];

function getInitials(name) {
  const parts = String(name || 'VL')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function LibraryAdmin({ embedded = false }) {
  const [storeState, setStoreState] = useState({
    students: [],
    settings: DEFAULT_LIBRARY_SETTINGS,
    metrics: computeDashboardMetrics([], DEFAULT_LIBRARY_SETTINGS),
    auditLogs: [],
    mode: 'local',
    loading: false,
    error: '',
    cloudSetupNeeded: false,
  });

  const [adminUser, setAdminUser] = useState(null);

  // Login inputs & security states
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);

  // Dashboard navigation & filters
  const [activeTab, setActiveTab] = useState('students');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(10);
  const [reminderPage, setReminderPage] = useState(1);
  const studentListTopRef = useRef(null);
  const reminderListTopRef = useRef(null);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [sendingBulk, setSendingBulk] = useState(false);
  const [qrModalStudent, setQrModalStudent] = useState(null);
  const [previewDocsStudent, setPreviewDocsStudent] = useState(null);

  // Modal state: { type: 'walkin' | 'approve' | 'renew' | 'edit' | 'rejoin', student?: object, presetSeat?: string }
  const [modal, setModal] = useState(null);

  useEffect(() => {
    const unsubAuth = subscribeLibraryAuth((user) => {
      setAdminUser(user);
    });
    return () => {
      unsubAuth();
    };
  }, []);

  const isAuthenticated =
    Boolean(adminUser) &&
    String(adminUser?.email || '').toLowerCase() === ALLOWED_ADMIN_EMAIL;

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const unsubStore = subscribeLibraryStore((snap) => setStoreState(snap));
    let unsubSess = null;
    if (!embedded) {
      registerAdminDeviceSession({ isFreshLogin: false });
      unsubSess = subscribeAdminSessions(() => {}, {
        onForcedLogout: (msg) => setLoginError(msg),
      });
    }
    return () => {
      unsubStore();
      if (unsubSess) unsubSess();
    };
  }, [isAuthenticated, embedded]);

  const { students, settings, metrics, auditLogs = [], mode } = storeState;

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setResetNotice('');

    const now = Date.now();
    if (now < lockoutUntil) {
      const waitSec = Math.ceil((lockoutUntil - now) / 1000);
      setLoginError(
        `Too many failed attempts. Please wait ${waitSec}s or use Forgot Password.`
      );
      return;
    }

    setLoginBusy(true);
    try {
      await signInLibraryAdmin(loginEmail, loginPassword);
      setLoginPassword('');
      setFailedAttempts(0);
      setLockoutUntil(0);
    } catch (err) {
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      if (nextFails >= 5) {
        setLockoutUntil(Date.now() + 60000);
        setLoginError(
          '5 failed attempts detected. Login locked for 60 seconds for security.'
        );
      } else {
        setLoginError(err?.message || 'Invalid admin email or password.');
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setLoginError('');
    setResetNotice('');
    setLoginBusy(true);
    try {
      await sendLibraryAdminPasswordReset(loginEmail);
      setResetNotice(
        `Password reset link sent to ${ALLOWED_ADMIN_EMAIL}. Check your Gmail inbox or spam folder.`
      );
    } catch (err) {
      setLoginError(err?.message || 'Unable to send password reset email.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOutLibraryAdmin();
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter === 'active') {
        if (!['active', 'expiring_soon', 'overdue'].includes(s.computedStatus)) return false;
      } else if (statusFilter !== 'all' && s.computedStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.phone || '').toLowerCase().includes(q) ||
        String(s.seatNumber || '').toLowerCase().includes(q) ||
        String(s.regId || '').toLowerCase().includes(q)
      );
    });
  }, [students, statusFilter, searchQuery]);

  const reminderQueue = useMemo(() => {
    return students
      .filter((s) => s.computedStatus === 'expiring_soon' || s.computedStatus === 'overdue')
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [students]);

  const REMINDER_PAGE_SIZE = 10;

  const totalStudentPages = Math.max(1, Math.ceil(filteredStudents.length / studentPageSize));
  const safeStudentPage = Math.min(Math.max(1, studentPage), totalStudentPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * studentPageSize;
    return filteredStudents.slice(start, start + studentPageSize);
  }, [filteredStudents, safeStudentPage, studentPageSize]);

  const totalReminderPages = Math.max(1, Math.ceil(reminderQueue.length / REMINDER_PAGE_SIZE));
  const safeReminderPage = Math.min(Math.max(1, reminderPage), totalReminderPages);
  const paginatedReminders = useMemo(() => {
    const start = (safeReminderPage - 1) * REMINDER_PAGE_SIZE;
    return reminderQueue.slice(start, start + REMINDER_PAGE_SIZE);
  }, [reminderQueue, safeReminderPage]);

  const handleStudentPageChange = (nextPage) => {
    setStudentPage(nextPage);
    if (studentListTopRef.current) {
      studentListTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleReminderPageChange = (nextPage) => {
    setReminderPage(nextPage);
    if (reminderListTopRef.current) {
      reminderListTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const seatLabels = useMemo(() => getSeatLabels(settings.totalSeats), [settings.totalSeats]);

  const handleWhatsAppRemind = async (student) => {
    try {
      const res = await sendSmartWhatsAppReminder(student, settings);
      if (res.mode === 'api' || res.mode === 'webhook') {
        showToast(
          `WhatsApp reminder sent automatically via ${settings.whatsappAccountName || 'Vidya Library'} API to ${student.name}!`
        );
      } else {
        showToast(`Opened Vidya Library WhatsApp chat for ${student.name}`);
      }
    } catch (err) {
      if (typeof window !== 'undefined') {
        window.open(buildWhatsAppUrl(student, settings), '_blank', 'noopener,noreferrer');
      }
      await recordReminderSent(student.id, 'whatsapp');
      showToast(`API failed (${err?.message || 'error'}). Opened WhatsApp chat fallback for ${student.name}.`);
    }
  };

  const handleSendAllReminders = async () => {
    const targets = reminderQueue.filter((s) => !s.remindedToday && s.phone);
    if (targets.length === 0) {
      showToast('All students in the queue have already been reminded today.');
      return;
    }
    setSendingBulk(true);
    let sent = 0;
    let failed = 0;
    for (const st of targets) {
      try {
        await sendSmartWhatsAppReminder(st, settings);
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    setSendingBulk(false);
    showToast(
      `Bulk WhatsApp dispatch finished: ${sent} sent${failed ? `, ${failed} failed` : ''}.`
    );
  };

  const handleEmailRemind = async (student) => {
    const url = buildEmailMailtoUrl(student, settings);
    if (typeof window !== 'undefined') {
      window.location.href = url;
    }
    await recordReminderSent(student.id, 'email');
    showToast(`Email reminder opened for ${student.name}`);
  };

  const handleMarkLeft = async (student) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Mark ${student.name} as Left Library and vacate seat ${student.seatNumber || 'none'}?`)
    ) {
      return;
    }
    await markStudentAsLeft(student.id);
    setSelectedSeat(null);
    showToast(`${student.name} moved to Left history; seat vacated.`);
  };

  const handleDeleteStudent = async (student) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Permanently delete record for ${student.name} (${student.regId})?`)
    ) {
      return;
    }
    await removeStudentRecord(student.id);
    showToast(`Deleted record for ${student.name}`);
  };

  const jumpToStatus = (filterId) => {
    setStatusFilter(filterId);
    setStudentPage(1);
    setActiveTab('students');
  };

  return (
    <div className="lms-admin-shell">
      {!embedded && (
        <Helmet bodyAttributes={{ class: 'theme-library' }}>
          <title>Library Management Dashboard | Vidya Library</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
      )}

      <div className="lms-admin-container">
        {!isAuthenticated ? (
          <div className="lms-auth-shell">
            <div className="lms-auth-card">
                <div className="lms-auth-header">
                  <VidyaLogo size={56} variant="hero" />
                  <h1
                    style={{
                      fontFamily: "'Playfair Display', serif",
                      fontSize: 24,
                      fontWeight: 900,
                      color: '#ffffff',
                      marginTop: 12,
                      lineHeight: 1.15,
                    }}
                  >
                    Vidya Library Admin
                  </h1>
                  <p style={{ fontSize: 12, color: '#fee2e2', marginTop: 4 }}>
                    Authorized Owner &amp; Management Portal
                  </p>
                  <span className="lms-auth-badge">
                    <ShieldCheck size={12} /> Firebase Encrypted Access
                  </span>
                </div>

                <div className="lms-auth-body">
                  {loginError && <div className="lms-error">{loginError}</div>}

                  {resetNotice && (
                    <div
                      style={{
                        background: '#f0fdf4',
                        color: '#166534',
                        border: '1px solid #bbf7d0',
                        borderRadius: 8,
                        padding: '10px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        marginBottom: 12,
                      }}
                    >
                      {resetNotice}
                    </div>
                  )}

                  <form onSubmit={handleLogin}>
                    <div className="lms-field" style={{ marginBottom: 14 }}>
                      <label htmlFor="admin-login-email">Admin Email *</label>
                      <input
                        id="admin-login-email"
                        name="adminEmail"
                        type="email"
                        autoComplete="username"
                        placeholder="Enter authorized admin email"
                        value={loginEmail}
                        onChange={(e) => {
                          setLoginError('');
                          setResetNotice('');
                          setLoginEmail(e.target.value);
                        }}
                        required
                      />
                    </div>

                    <div className="lms-field" style={{ marginBottom: 10 }}>
                      <label htmlFor="admin-login-password">Password *</label>
                      <div className="lms-pw-wrap">
                        <input
                          id="admin-login-password"
                          name="adminPassword"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter admin password"
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginError('');
                            setLoginPassword(e.target.value);
                          }}
                          required
                        />
                        <button
                          type="button"
                          className="lms-pw-toggle"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginBottom: 16,
                      }}
                    >
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        disabled={loginBusy}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--library-color)',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        Forgot Password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      className="lms-btn lms-btn-primary"
                      style={{ width: '100%', padding: '12px 18px', fontSize: 14 }}
                      disabled={loginBusy}
                    >
                      <Lock size={15} />
                      {loginBusy ? 'Signing In...' : 'Sign In Securely'}
                    </button>
                  </form>
                </div>

                <div className="lms-auth-footer">
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: '#475569',
                      fontWeight: 600,
                    }}
                  >
                    <ShieldCheck size={13} color="#16a34a" /> Restricted Access · Authorized Admin Only
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <a
                      href="https://www.vidyagroups.in/library"
                      style={{ fontSize: 12, color: 'var(--library-color)', fontWeight: 600 }}
                    >
                      ← Back to Vidya Library Page
                    </a>
                  </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ── Top Bar ── */}
            <div className="lms-admin-topbar">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1
                    style={{
                      fontFamily: "'Playfair Display', serif",
                      fontSize: 'clamp(1.5rem, 3vw, 2rem)',
                      color: 'var(--text-dark)',
                    }}
                  >
                    Library Management Dashboard
                  </h1>
                  <span className={`lms-mode-badge ${mode}`}>
                    <Database size={12} />
                    {mode === 'firebase' ? 'Firebase Cloud Live' : 'Local Mode (Browser Storage)'}
                  </span>
                  <span className="lms-mode-badge firebase">
                    <ShieldCheck size={12} /> {adminUser?.email}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  Track active readers, fee dues, left students, seat occupancy &amp; automated reminders.
                </p>
              </div>

              <div className="lms-topbar-actions">
                <button
                  type="button"
                  className="lms-btn lms-btn-primary"
                  onClick={() => setModal({ type: 'walkin' })}
                >
                  <Plus size={16} /> Add Walk-in Student
                </button>
                <a href="https://www.vidyagroups.in/library-register" className="lms-btn lms-btn-outline">
                  <ExternalLink size={15} /> Registration Form
                </a>
                <a
                  href="/library-qr-card.html"
                  target="_blank"
                  rel="noreferrer"
                  className="lms-btn lms-btn-outline"
                  title="Print Office QR Standee Poster"
                >
                  <QrCode size={15} /> Office QR Poster
                </a>
                <button
                  type="button"
                  className="lms-btn lms-btn-outline"
                  onClick={() => exportStudentsToCSV(students)}
                >
                  <Download size={15} /> Export CSV
                </button>
                {!embedded && (
                  <button
                    type="button"
                    className="lms-btn lms-btn-outline"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} /> Logout
                  </button>
                )}
              </div>
            </div>

            {toastMsg && (
              <div
                style={{
                  background: '#166534',
                  color: 'white',
                  padding: '10px 14px',
                  borderRadius: 10,
                  marginBottom: 16,
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>{toastMsg}</span>
                <button
                  type="button"
                  onClick={() => setToastMsg('')}
                  style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {storeState.cloudSetupNeeded && (
              <div
                style={{
                  background: '#fffbeb',
                  border: '1px solid #fcd34d',
                  color: '#92400e',
                  padding: '12px 16px',
                  borderRadius: 10,
                  marginBottom: 16,
                  fontSize: 13,
                  lineHeight: 1.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  <strong>Firebase project &ldquo;vidya-library01&rdquo; is linked!</strong> To enable multi-device Cloud Sync, open Firebase Console → Firestore Database → click <strong>&ldquo;Create database&rdquo; (Start in test mode)</strong>. Until then, Local Mode is active.
                </span>
                <a
                  href="https://console.firebase.google.com/project/vidya-library01/firestore"
                  target="_blank"
                  rel="noreferrer"
                  className="lms-btn lms-btn-amber lms-btn-sm"
                >
                  <ExternalLink size={13} /> Open Firestore Setup
                </a>
              </div>
            )}

            {storeState.error && <div className="lms-error">{storeState.error}</div>}

            {/* ── 6 KPI Cards ── */}
            <div className="lms-kpi-grid">
              <button
                type="button"
                className={`lms-kpi-card ${statusFilter === 'active' && activeTab === 'students' ? 'selected' : ''}`}
                onClick={() => jumpToStatus('active')}
              >
                <UserCheck size={20} color="#16a34a" />
                <div className="lms-kpi-num">{metrics.activeCount}</div>
                <div className="lms-kpi-label">Active Studying</div>
                <div className="lms-kpi-sub">
                  {metrics.occupiedCount} / {settings.totalSeats} Seats Occupied
                </div>
              </button>

              <button
                type="button"
                className={`lms-kpi-card ${statusFilter === 'expiring_soon' && activeTab === 'students' ? 'selected' : ''}`}
                onClick={() => jumpToStatus('expiring_soon')}
              >
                <Clock size={20} color="#d97706" />
                <div className="lms-kpi-num">{metrics.expiringSoon}</div>
                <div className="lms-kpi-label">Expiring ≤ {settings.reminderDaysBefore} Days</div>
                <div className="lms-kpi-sub">Send renewal reminder</div>
              </button>

              <button
                type="button"
                className={`lms-kpi-card ${statusFilter === 'overdue' && activeTab === 'students' ? 'selected' : ''}`}
                onClick={() => jumpToStatus('overdue')}
              >
                <AlertTriangle size={20} color="#dc2626" />
                <div className="lms-kpi-num">{metrics.feeDue}</div>
                <div className="lms-kpi-label">Fee Due / Overdue</div>
                <div className="lms-kpi-sub">Est. ₹{metrics.estimatedDueAmount.toLocaleString('en-IN')}</div>
              </button>

              <button
                type="button"
                className={`lms-kpi-card ${statusFilter === 'left' && activeTab === 'students' ? 'selected' : ''}`}
                onClick={() => jumpToStatus('left')}
              >
                <UserX size={20} color="#64748b" />
                <div className="lms-kpi-num">{metrics.left}</div>
                <div className="lms-kpi-label">Left Library</div>
                <div className="lms-kpi-sub">History preserved</div>
              </button>

              <button
                type="button"
                className={`lms-kpi-card ${statusFilter === 'pending' && activeTab === 'students' ? 'selected' : ''}`}
                onClick={() => jumpToStatus('pending')}
              >
                <UserPlus size={20} color="#2563eb" />
                <div className="lms-kpi-num">{metrics.pending}</div>
                <div className="lms-kpi-label">Pending Approvals</div>
                <div className="lms-kpi-sub">New online forms</div>
              </button>

              <button
                type="button"
                className="lms-kpi-card"
                onClick={() => jumpToStatus('all')}
              >
                <IndianRupee size={20} color="#16a34a" />
                <div className="lms-kpi-num">₹{metrics.monthlyCollection.toLocaleString('en-IN')}</div>
                <div className="lms-kpi-label">Monthly Collection</div>
                <div className="lms-kpi-sub">
                  UPI: ₹{(metrics.monthlyUpiCollection || 0).toLocaleString('en-IN')} · Cash: ₹
                  {(metrics.monthlyCashCollection || 0).toLocaleString('en-IN')}
                </div>
              </button>
            </div>

            {/* ── Navigation Tabs ── */}
            <div className="lms-tabs">
              <button
                type="button"
                className={`lms-tab ${activeTab === 'students' ? 'active' : ''}`}
                onClick={() => setActiveTab('students')}
              >
                <Users size={16} /> Students ({students.length})
              </button>
              <button
                type="button"
                className={`lms-tab ${activeTab === 'seats' ? 'active' : ''}`}
                onClick={() => setActiveTab('seats')}
              >
                <Armchair size={16} /> Seat Map ({metrics.availableSeatsCount} Free)
              </button>
              <button
                type="button"
                className={`lms-tab ${activeTab === 'reminders' ? 'active' : ''}`}
                onClick={() => setActiveTab('reminders')}
              >
                <Bell size={16} /> Auto-Reminders ({reminderQueue.length})
              </button>
              <button
                type="button"
                className={`lms-tab ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <Settings size={16} /> QR Code &amp; Settings
              </button>
              <button
                type="button"
                className={`lms-tab ${activeTab === 'audit' ? 'active' : ''}`}
                onClick={() => setActiveTab('audit')}
              >
                <ShieldCheck size={16} /> Security &amp; Audit ({auditLogs.length})
              </button>
            </div>

            {/* ── TAB 1: STUDENTS TABLE ── */}
            {activeTab === 'students' && (
              <div ref={studentListTopRef}>
                <div className="lms-toolbar">
                  <div className="lms-search-box">
                    <Search size={15} className="lms-search-icon" />
                    <input
                      id="lms-student-search"
                      name="studentSearch"
                      type="text"
                      placeholder="Search by name, mobile, seat or Reg ID..."
                      aria-label="Search students by name, mobile, seat or Reg ID"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setStudentPage(1);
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
                          setStudentPage(1);
                        }}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lms-table-wrap">
                  <table className="lms-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Seat &amp; Shift</th>
                        <th>Plan &amp; Fee</th>
                        <th>Start → Expiry</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedStudents.length === 0 ? (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                            No matching student records found.
                          </td>
                        </tr>
                      ) : (
                        paginatedStudents.map((st) => {
                          const meta = STATUS_META[st.computedStatus] || STATUS_META.active;
                          const kycCount = [
                            st.studentPhoto,
                            st.aadhaarFrontPhoto,
                            st.aadhaarBackPhoto,
                          ].filter(Boolean).length;
                          return (
                            <tr key={st.id}>
                              <td data-label="Student">
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                                  <button
                                    type="button"
                                    className="lms-avatar-btn"
                                    onClick={() =>
                                      kycCount > 0 || st.paymentScreenshot || st.pendingRenewalScreenshot
                                        ? setPreviewDocsStudent(st)
                                        : setModal({ type: 'edit', student: st })
                                    }
                                    title={
                                      kycCount > 0
                                        ? 'View student photo & Aadhaar'
                                        : 'Upload student photo & Aadhaar'
                                    }
                                  >
                                    <KycImage
                                      src={st.studentPhoto}
                                      alt={st.name}
                                      className="lms-avatar-img"
                                      fallback={
                                        <span className="lms-avatar-initials">
                                          {getInitials(st.name)}
                                        </span>
                                      }
                                    />
                                  </button>
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 700, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                      <span>{st.name}</span>
                                      {st.lockerRequired && (
                                        <span className="lms-locker-badge" title="Dedicated book locker assigned (+₹100)">
                                          Locker ✓
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                      {st.phone} · {st.regId}
                                    </div>
                                    {st.utr && (
                                      <div style={{ fontSize: 11, color: '#1d4ed8' }}>
                                        UTR: {st.utr}
                                      </div>
                                    )}
                                    {st.pendingRenewalUtr && (
                                      <div style={{ fontSize: 11, color: '#b45309', fontWeight: 700 }}>
                                        Renewal UTR: {st.pendingRenewalUtr}
                                      </div>
                                    )}
                                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                                      {kycCount > 0 ? (
                                        <button
                                          type="button"
                                          className="lms-doc-pill"
                                          onClick={() => setPreviewDocsStudent(st)}
                                        >
                                          <CreditCard size={11} /> Photo &amp; Aadhaar ({kycCount}/3)
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          className="lms-doc-pill missing"
                                          onClick={() => setModal({ type: 'edit', student: st })}
                                        >
                                          <Camera size={11} /> + Add Photo / Aadhaar
                                        </button>
                                      )}
                                      {(st.paymentScreenshot || st.pendingRenewalScreenshot) && (
                                        <button
                                          type="button"
                                          onClick={() => setPreviewDocsStudent(st)}
                                          style={{
                                            marginTop: 4,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            fontSize: 11,
                                            fontWeight: 700,
                                            color: '#1d4ed8',
                                            background: '#eff6ff',
                                            border: '1px solid #bfdbfe',
                                            padding: '2px 8px',
                                            borderRadius: 999,
                                            cursor: 'pointer',
                                          }}
                                        >
                                          <Eye size={11} /> Payment Proof
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td data-label="Seat & Shift">
                                <div style={{ fontWeight: 700 }}>
                                  {st.seatNumber || (st.previousSeat ? `Prev: ${st.previousSeat}` : 'Unassigned')}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{st.shift}</div>
                              </td>
                              <td data-label="Plan & Fee">
                                <div style={{ fontWeight: 600 }}>{st.planName}</div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  Plan Fee: ₹{st.planPrice} · Paid: ₹
                                  {st.computedStatus === 'pending' ? 0 : st.lastPaymentAmount}
                                </div>
                                {Array.isArray(st.payments) && st.payments.length > 1 && (
                                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                    All-time total ({st.payments.length} payments): ₹{st.totalPaid}
                                  </div>
                                )}
                                {st.balanceDue > 0 && (
                                  <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 700 }}>
                                    Balance Pending: ₹{st.balanceDue}
                                  </div>
                                )}
                                {st.couponDiscount > 0 && (
                                  <div style={{ fontSize: 11, color: '#166534', fontWeight: 600 }}>
                                    Coupon {st.couponCode}: -₹{st.couponDiscount}
                                  </div>
                                )}
                                {st.isSecurityFlagged && (
                                  <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 800, marginTop: 2 }}>
                                    ⚠ Fee/Data Mismatch (True Fee: ₹{st.expectedFee})
                                  </div>
                                )}
                              </td>
                              <td data-label="Start → Expiry">
                                <div>
                                  {st.formattedStartDate} → <strong>{st.formattedExpiryDate}</strong>
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{st.daysNote}</div>
                              </td>
                              <td data-label="Status">
                                <span className={`lms-badge ${meta.cls}`}>{meta.label}</span>
                                {st.remindedToday && (
                                  <div style={{ fontSize: 10, color: '#166534', marginTop: 4, fontWeight: 600 }}>
                                    Reminded Today ✓
                                  </div>
                                )}
                              </td>
                              <td data-label="Actions">
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                  {st.computedStatus === 'pending' && (
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-green lms-btn-sm"
                                      onClick={() => setModal({ type: 'approve', student: st })}
                                    >
                                      <CheckCircle2 size={13} /> Approve
                                    </button>
                                  )}

                                  {['active', 'expiring_soon', 'overdue'].includes(st.computedStatus) && (
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-primary lms-btn-sm"
                                      onClick={() => setModal({ type: 'renew', student: st })}
                                    >
                                      <RefreshCw size={13} /> Renew
                                    </button>
                                  )}

                                  {['active', 'expiring_soon', 'overdue'].includes(st.computedStatus) && (
                                    <button
                                      type="button"
                                      className={`lms-btn lms-btn-sm ${
                                        ['expiring_soon', 'overdue'].includes(st.computedStatus)
                                          ? 'lms-btn-amber'
                                          : 'lms-btn-outline'
                                      }`}
                                      onClick={() => handleWhatsAppRemind(st)}
                                      title="Send WhatsApp fee reminder"
                                    >
                                      <Send size={13} /> Send Reminder
                                    </button>
                                  )}

                                  {['active', 'expiring_soon', 'overdue', 'pending'].includes(st.computedStatus) && (
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-outline lms-btn-sm"
                                      onClick={() => setQrModalStudent(st)}
                                      title="View exact-amount payment QR or set custom fee"
                                    >
                                      <QrCode size={13} /> QR
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    className="lms-btn lms-btn-outline lms-btn-sm"
                                    onClick={() => setModal({ type: 'edit', student: st })}
                                    title="Edit student details, KYC docs, or adjust fee"
                                  >
                                    <Edit3 size={13} /> Edit / KYC
                                  </button>

                                  {st.computedStatus === 'left' ? (
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-green lms-btn-sm"
                                      onClick={() => setModal({ type: 'rejoin', student: st })}
                                    >
                                      Rejoin
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="lms-btn lms-btn-outline lms-btn-sm"
                                      onClick={() => handleMarkLeft(st)}
                                      title="Mark as Left & vacate seat"
                                    >
                                      Left
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    className="lms-btn lms-btn-outline lms-btn-sm"
                                    onClick={() => handleDeleteStudent(st)}
                                    title="Delete record"
                                    style={{ color: '#b91c1c' }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <PaginationBar
                  currentPage={safeStudentPage}
                  totalItems={filteredStudents.length}
                  pageSize={studentPageSize}
                  onPageChange={handleStudentPageChange}
                  onPageSizeChange={(nextSize) => {
                    setStudentPageSize(nextSize);
                    setStudentPage(1);
                  }}
                  itemLabel="students"
                />
              </div>
            )}

            {/* ── TAB 2: 50-SEAT LIVE MAP ── */}
            {activeTab === 'seats' && (
              <div className="lms-card">
                <div className="lms-card-header">
                  <div>
                    <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
                      Live Seat Map ({metrics.occupiedCount} Occupied · {metrics.availableSeatsCount} Free)
                    </h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      Click any occupied seat for quick actions, or click a free seat to assign a walk-in student.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11, fontWeight: 700 }}>
                    <span className="lms-badge lms-badge-active">Active</span>
                    <span className="lms-badge lms-badge-expiring_soon">Expiring Soon</span>
                    <span className="lms-badge lms-badge-overdue">Fee Due</span>
                    <span className="lms-badge lms-badge-pending">Pending</span>
                    <span className="lms-badge lms-badge-left">Free</span>
                  </div>
                </div>

                {selectedSeat && metrics.occupiedSeats[selectedSeat] && (
                  <div
                    style={{
                      background: 'var(--off-white)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 16,
                      marginBottom: 18,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    {(() => {
                      const occ = metrics.occupiedSeats[selectedSeat];
                      const hasAnyDocs = Boolean(
                        occ.studentPhoto || occ.aadhaarFrontPhoto || occ.aadhaarBackPhoto || occ.paymentScreenshot
                      );
                      return (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button
                              type="button"
                              className="lms-avatar-btn"
                              onClick={() =>
                                hasAnyDocs
                                  ? setPreviewDocsStudent(occ)
                                  : setModal({ type: 'edit', student: occ })
                              }
                              title={hasAnyDocs ? 'View student photo & Aadhaar' : 'Upload photo & Aadhaar'}
                            >
                              <KycImage
                                src={occ.studentPhoto}
                                alt={occ.name}
                                className="lms-avatar-img"
                                fallback={<span className="lms-avatar-initials">{getInitials(occ.name)}</span>}
                              />
                            </button>
                            <div>
                              <strong style={{ fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span>Seat {selectedSeat}: {occ.name}</span>
                                {occ.lockerRequired && (
                                  <span className="lms-locker-badge">Locker ✓</span>
                                )}
                              </strong>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                                {occ.phone} · {occ.planName} · Valid till {occ.formattedExpiryDate} ({occ.daysNote})
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="lms-btn lms-btn-outline lms-btn-sm"
                              onClick={() =>
                                hasAnyDocs
                                  ? setPreviewDocsStudent(occ)
                                  : setModal({ type: 'edit', student: occ })
                              }
                            >
                              <CreditCard size={13} /> {hasAnyDocs ? 'Photo & Aadhaar' : 'Upload KYC'}
                            </button>
                            <button
                              type="button"
                              className="lms-btn lms-btn-amber lms-btn-sm"
                              onClick={() => handleWhatsAppRemind(occ)}
                            >
                              <MessageCircle size={13} /> WhatsApp Remind
                            </button>
                            <button
                              type="button"
                              className="lms-btn lms-btn-primary lms-btn-sm"
                              onClick={() => setModal({ type: 'renew', student: occ })}
                            >
                              <RefreshCw size={13} /> Renew
                            </button>
                            <button
                              type="button"
                              className="lms-btn lms-btn-outline lms-btn-sm"
                              onClick={() => handleMarkLeft(occ)}
                            >
                              Vacate Seat
                            </button>
                            <button
                              type="button"
                              className="lms-btn lms-btn-outline lms-btn-sm"
                              onClick={() => setSelectedSeat(null)}
                            >
                              Close
                            </button>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                <div className="lms-seat-map-grid">
                  {seatLabels.map((seat) => {
                    const occupant = metrics.occupiedSeats[seat];
                    const tileStatus = occupant ? occupant.computedStatus : 'free';
                    return (
                      <button
                        key={seat}
                        type="button"
                        className={`lms-seat-tile status-${tileStatus}`}
                        onClick={() => {
                          if (occupant) {
                            setSelectedSeat(seat);
                          } else {
                            setModal({ type: 'walkin', presetSeat: seat });
                          }
                        }}
                      >
                        <div style={{ fontWeight: 800, fontSize: 13 }}>{seat}</div>
                        <div
                          style={{
                            fontSize: 10,
                            marginTop: 4,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {occupant ? occupant.name.split(' ')[0] : 'Available'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── TAB 3: AUTO-REMINDERS ── */}
            {activeTab === 'reminders' && (
              <div className="lms-settings-grid">
                <div className="lms-card" ref={reminderListTopRef}>
                  <div className="lms-card-header">
                    <div>
                      <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
                        Expiring &amp; Overdue Queue ({reminderQueue.length})
                      </h2>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Students expiring within {settings.reminderDaysBefore} days or past due date.
                      </p>
                    </div>
                    {settings.whatsappAutoMode !== 'manual_link' &&
                      reminderQueue.some((s) => !s.remindedToday) && (
                        <button
                          type="button"
                          className="lms-btn lms-btn-green lms-btn-sm"
                          disabled={sendingBulk}
                          onClick={handleSendAllReminders}
                        >
                          <Send size={13} />{' '}
                          {sendingBulk
                            ? 'Sending...'
                            : `Send All via WhatsApp API (${
                                reminderQueue.filter((s) => !s.remindedToday).length
                              })`}
                        </button>
                      )}
                  </div>

                  {reminderQueue.length === 0 ? (
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '16px 0' }}>
                      Great! No memberships are expiring in the next {settings.reminderDaysBefore} days.
                    </p>
                  ) : (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {paginatedReminders.map((st) => (
                        <div
                          key={st.id}
                          style={{
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            padding: 14,
                            background: 'var(--off-white)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <strong>{st.name}</strong>
                              <span
                                className={`lms-badge ${
                                  st.computedStatus === 'overdue'
                                    ? 'lms-badge-overdue'
                                    : 'lms-badge-expiring_soon'
                                }`}
                              >
                                {st.daysNote}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                              Seat {st.seatNumber || 'Counter'} · {st.planName} (₹{st.planPrice}) · Expires {st.formattedExpiryDate}
                            </div>
                            {st.remindedToday && (
                              <div style={{ fontSize: 11, color: '#166534', fontWeight: 700, marginTop: 3 }}>
                                Reminded Today ✓ ({st.lastReminderChannel || 'whatsapp'})
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="lms-btn lms-btn-green lms-btn-sm"
                              onClick={() => handleWhatsAppRemind(st)}
                            >
                              <Send size={13} /> Send Reminder
                            </button>
                            <button
                              type="button"
                              className="lms-btn lms-btn-outline lms-btn-sm"
                              onClick={() => setQrModalStudent(st)}
                            >
                              <QrCode size={13} /> QR
                            </button>
                            <a
                              href={buildWhatsAppUrl(st, settings)}
                              target="_blank"
                              rel="noreferrer"
                              className="lms-btn lms-btn-outline lms-btn-sm"
                              onClick={() => recordReminderSent(st.id, 'whatsapp')}
                              title="Open WhatsApp chat manually"
                            >
                              <MessageCircle size={13} /> Chat
                            </a>
                            {st.email && (
                              <button
                                type="button"
                                className="lms-btn lms-btn-outline lms-btn-sm"
                                onClick={() => handleEmailRemind(st)}
                              >
                                <Mail size={13} /> Email
                              </button>
                            )}
                            <button
                              type="button"
                              className="lms-btn lms-btn-primary lms-btn-sm"
                              onClick={() => setModal({ type: 'renew', student: st })}
                            >
                              Renew
                            </button>
                          </div>
                        </div>
                      ))}
                      </div>
                      <PaginationBar
                        currentPage={safeReminderPage}
                        totalItems={reminderQueue.length}
                        pageSize={REMINDER_PAGE_SIZE}
                        onPageChange={handleReminderPageChange}
                        itemLabel="reminders"
                      />
                    </>
                  )}
                </div>

                <ReminderSettingsCard students={students} settings={settings} onSaved={showToast} />
              </div>
            )}

            {/* ── TAB 4: QR CODE & SETTINGS ── */}
            {activeTab === 'settings' && (
              <SettingsTabPanel
                settings={settings}
                onSaved={showToast}
                onExport={() => exportStudentsToCSV(students)}
              />
            )}

            {/* ── TAB 5: SECURITY & AUDIT ── */}
            {activeTab === 'audit' && (
              <div className="lms-card">
                <div className="lms-card-header">
                  <div>
                    <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
                      Zero-Trust Security &amp; Audit Log
                    </h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      Student PII &amp; WhatsApp API secrets are locked to authenticated admin only; public pages read sanitized seat occupancy only.
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                  {[
                    'Firestore PII Admin-Only',
                    'Secrets Isolated (library_config/secrets)',
                    'Private Blob Admin Proxy',
                    'Magic-Byte Upload Verification',
                    'Rate-Limited Uploads',
                    'Coupon/Fee Tamper Guard',
                    'Max 3 Active Devices Lock',
                  ].map((badge) => (
                    <span key={badge} className="lms-badge lms-badge-active">
                      ✓ {badge}
                    </span>
                  ))}
                </div>
                <AdminDevicesCard onNotify={showToast} />
                {auditLogs.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    No audit actions logged yet in this database. Admin approvals, renewals, edits, and settings updates appear here automatically.
                  </p>
                ) : (
                  <div className="lms-table-wrap">
                    <table className="lms-table">
                      <thead>
                        <tr>
                          <th>Timestamp (IST)</th>
                          <th>Action</th>
                          <th>Summary</th>
                          <th>Admin</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((log) => {
                          const isAlertAction =
                            log.action === 'device_evicted' || log.action === 'device_revoked';
                          return (
                            <tr key={log.id}>
                              <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                                {formatAuditDateTimeIST(log.createdAt)}
                              </td>
                              <td>
                                <span
                                  className={`lms-badge ${
                                    isAlertAction ? 'lms-badge-overdue' : 'lms-badge-pending'
                                  }`}
                                >
                                  {log.action}
                                </span>
                              </td>
                              <td style={{ fontSize: 13 }}>{log.summary}</td>
                              <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{log.adminEmail}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Modals ── */}
      {modal && (
        <StudentActionModal
          key={`${modal.type}-${modal.student?.id || modal.presetSeat || 'new'}`}
          modal={modal}
          settings={settings}
          occupiedSeats={metrics.occupiedSeats}
          seatLabels={seatLabels}
          onClose={() => setModal(null)}
          onDone={(msg) => {
            setModal(null);
            showToast(msg);
          }}
        />
      )}

      {qrModalStudent && (
        <StudentQrModal
          key={qrModalStudent.id}
          student={qrModalStudent}
          settings={settings}
          onClose={() => setQrModalStudent(null)}
          onSendReminder={(st) => {
            setQrModalStudent(null);
            handleWhatsAppRemind(st);
          }}
          onSaved={(msg) => {
            showToast(msg);
          }}
        />
      )}

      {previewDocsStudent && (
        <StudentDocsPreviewModal
          student={previewDocsStudent}
          onClose={() => setPreviewDocsStudent(null)}
          onEditDocs={() => {
            const target = previewDocsStudent;
            setPreviewDocsStudent(null);
            setModal({ type: 'edit', student: target });
          }}
        />
      )}
    </div>
  );
}

// ── Sub-Panels (Reminder Settings, Main Settings, Action Modal) ───────────────

function ReminderSettingsCard({ students = [], settings, onSaved }) {
  const [days, setDays] = useState(String(settings.reminderDaysBefore));
  const [template, setTemplate] = useState(settings.reminderTemplate);
  const [whatsappAccountName, setWhatsappAccountName] = useState(
    settings.whatsappAccountName || 'Vidya Library'
  );
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber || '919999893075');
  const [whatsappAutoMode, setWhatsappAutoMode] = useState(
    settings.whatsappAutoMode || 'manual_link'
  );
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState(
    settings.whatsappPhoneNumberId || ''
  );
  const [whatsappAccessToken, setWhatsappAccessToken] = useState(
    settings.whatsappAccessToken || ''
  );
  const [whatsappTemplateName, setWhatsappTemplateName] = useState(
    settings.whatsappTemplateName || ''
  );
  const [whatsappWebhookUrl, setWhatsappWebhookUrl] = useState(
    settings.whatsappWebhookUrl || ''
  );
  const [renewalBaseUrl, setRenewalBaseUrl] = useState(
    settings.renewalBaseUrl || 'https://www.vidyagroups.in/library-register'
  );
  const [testPhone, setTestPhone] = useState('');
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  const buildDraftSettings = () => ({
    ...settings,
    reminderDaysBefore: Math.max(1, Number(days) || 3),
    reminderTemplate: template,
    whatsappAccountName: whatsappAccountName.trim() || 'Vidya Library',
    whatsappNumber: whatsappNumber.replace(/\D/g, ''),
    whatsappAutoMode,
    whatsappPhoneNumberId: whatsappPhoneNumberId.trim(),
    whatsappAccessToken: whatsappAccessToken.trim(),
    whatsappTemplateName: whatsappTemplateName.trim(),
    whatsappWebhookUrl: whatsappWebhookUrl.trim(),
    renewalBaseUrl: renewalBaseUrl.trim(),
  });

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateLibrarySettings(buildDraftSettings());
      onSaved('Vidya Library WhatsApp & reminder settings saved!');
    } finally {
      setSaving(false);
    }
  };

  const handleTestSend = async () => {
    const digits = testPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      onSaved('Please enter a valid 10-digit test mobile number first.');
      return;
    }
    setTesting(true);
    try {
      const draft = buildDraftSettings();
      const matched = (students || []).find(
        (s) => String(s.phone || '').slice(-10) === digits.slice(-10)
      );
      const targetStudent = matched || {
        id: 'test',
        regId: 'VL-TEST-001',
        name: 'Test Student',
        phone: digits,
        planName: settings.plans[0]?.name || 'Monthly (1 Month)',
        planPrice: settings.plans[0]?.price || 1000,
        seatNumber: 'S-01',
        expiryDate: addDaysISO(getTodayISO(), 2),
        daysNote: '2 days left',
      };
      const res = await sendSmartWhatsAppReminder(targetStudent, draft);
      onSaved(
        res.mode === 'link'
          ? `Opened WhatsApp reminder (${targetStudent.name} · ₹${targetStudent.planPrice}) for ${digits}.`
          : `Test WhatsApp reminder sent automatically (${targetStudent.name} · ₹${targetStudent.planPrice}) to ${digits}!`
      );
    } catch (err) {
      onSaved(`Test failed: ${err?.message || 'Check your WhatsApp API credentials.'}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="lms-card">
      <div className="lms-card-header">
        <div>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
            Vidya Library WhatsApp Account &amp; Auto-Sender
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Connect your Vidya Library WhatsApp Business / Cloud API account for 1-click &amp; automatic reminders.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <div className="lms-form-grid" style={{ marginBottom: 14 }}>
          <div className="lms-field">
            <label htmlFor="rem-wa-name">WhatsApp Account Name</label>
            <input
              id="rem-wa-name"
              name="whatsappAccountName"
              type="text"
              value={whatsappAccountName}
              onChange={(e) => setWhatsappAccountName(e.target.value)}
              placeholder="Vidya Library"
            />
          </div>
          <div className="lms-field">
            <label htmlFor="rem-wa-number">Official WhatsApp Number (with 91)</label>
            <input
              id="rem-wa-number"
              name="whatsappNumber"
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="919999893075"
            />
          </div>
          <div className="lms-field">
            <label htmlFor="rem-days">Reminder Window (Days Before Expiry)</label>
            <select id="rem-days" name="reminderDays" value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="2">2 Days Before Expiry</option>
              <option value="3">3 Days Before Expiry (Recommended)</option>
              <option value="5">5 Days Before Expiry</option>
              <option value="7">7 Days Before Expiry</option>
            </select>
          </div>
          <div className="lms-field">
            <label htmlFor="rem-wa-mode">WhatsApp Sending Mode</label>
            <select
              id="rem-wa-mode"
              name="whatsappAutoMode"
              value={whatsappAutoMode}
              onChange={(e) => setWhatsappAutoMode(e.target.value)}
            >
              <option value="manual_link">
                WhatsApp Business App (1-Click Pre-filled Chat — Free)
              </option>
              <option value="meta_cloud_api">
                Official Meta WhatsApp Cloud API (100% Automatic)
              </option>
              <option value="webhook_api">
                Wati / Interakt / AiSensy / Webhook API (100% Automatic)
              </option>
            </select>
          </div>
        </div>

        {whatsappAutoMode === 'meta_cloud_api' && (
          <div
            style={{
              background: 'var(--off-white)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <div className="lms-form-grid">
              <div className="lms-field">
                <label htmlFor="rem-meta-phone-id">Meta Phone Number ID *</label>
                <input
                  id="rem-meta-phone-id"
                  name="whatsappPhoneNumberId"
                  type="text"
                  value={whatsappPhoneNumberId}
                  onChange={(e) => setWhatsappPhoneNumberId(e.target.value)}
                  placeholder="e.g. 345678901234567"
                />
              </div>
              <div className="lms-field">
                <label htmlFor="rem-meta-template">Approved Template Name (Optional)</label>
                <input
                  id="rem-meta-template"
                  name="whatsappTemplateName"
                  type="text"
                  value={whatsappTemplateName}
                  onChange={(e) => setWhatsappTemplateName(e.target.value)}
                  placeholder="e.g. vidya_library_fee_reminder"
                />
              </div>
              <div className="lms-field lms-form-full">
                <label htmlFor="rem-meta-token">Meta Permanent Access Token *</label>
                <input
                  id="rem-meta-token"
                  name="whatsappAccessToken"
                  type="password"
                  value={whatsappAccessToken}
                  onChange={(e) => setWhatsappAccessToken(e.target.value)}
                  placeholder="EAA..."
                />
              </div>
            </div>
          </div>
        )}

        {whatsappAutoMode === 'webhook_api' && (
          <div
            style={{
              background: 'var(--off-white)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <div className="lms-form-grid">
              <div className="lms-field lms-form-full">
                <label htmlFor="rem-webhook-url">Webhook / Provider API URL *</label>
                <input
                  id="rem-webhook-url"
                  name="whatsappWebhookUrl"
                  type="url"
                  value={whatsappWebhookUrl}
                  onChange={(e) => setWhatsappWebhookUrl(e.target.value)}
                  placeholder="https://live-mt-server.wati.io/..."
                />
              </div>
              <div className="lms-field lms-form-full">
                <label htmlFor="rem-webhook-token">API Key / Bearer Token (Optional)</label>
                <input
                  id="rem-webhook-token"
                  name="webhookToken"
                  type="password"
                  value={whatsappAccessToken}
                  onChange={(e) => setWhatsappAccessToken(e.target.value)}
                  placeholder="Optional Bearer token"
                />
              </div>
            </div>
          </div>
        )}

        <div className="lms-field" style={{ marginBottom: 14 }}>
          <label htmlFor="rem-base-url">Student QR Renewal Base URL (for {'{paymentLink}'})</label>
          <input
            id="rem-base-url"
            name="renewalBaseUrl"
            type="url"
            value={renewalBaseUrl}
            onChange={(e) => setRenewalBaseUrl(e.target.value)}
            placeholder="https://www.vidyagroups.in/library-register"
          />
        </div>

        <div className="lms-field" style={{ marginBottom: 14 }}>
          <label htmlFor="rem-template">
            Reminder Message Template (Variables: {'{name}'}, {'{plan}'}, {'{seat}'}, {'{expiryDate}'}, {'{daysNote}'}, {'{amount}'}, {'{paymentLink}'})
          </label>
          <textarea
            id="rem-template"
            name="reminderTemplate"
            rows={9}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="submit" className="lms-btn lms-btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save WhatsApp & Reminder Settings'}
          </button>
        </div>
      </form>

      <div
        style={{
          marginTop: 16,
          padding: 12,
          borderRadius: 10,
          background: 'var(--off-white)',
          border: '1px solid var(--border)',
        }}
      >
        <label htmlFor="rem-test-phone" style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
          Test Send Reminder (Verify your Vidya Library WhatsApp setup)
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            id="rem-test-phone"
            name="testPhone"
            type="tel"
            placeholder="Enter 10-digit WhatsApp number"
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            style={{
              flex: '1 1 200px',
              padding: '8px 12px',
              border: '1.5px solid var(--border)',
              borderRadius: 8,
              fontSize: 13,
            }}
          />
          <button
            type="button"
            className="lms-btn lms-btn-green lms-btn-sm"
            disabled={testing}
            onClick={handleTestSend}
          >
            <Send size={13} /> {testing ? 'Sending...' : 'Test Send Reminder'}
          </button>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          padding: 14,
          borderRadius: 10,
          background: '#f0fdf4',
          border: '1px solid #bbf7d0',
          fontSize: 12,
          color: '#166534',
          lineHeight: 1.6,
        }}
      >
        <strong>100% Automatic Daily WhatsApp + Email Cron Included:</strong>
        <br />
        <code>.github/workflows/library-reminders.yml</code> runs every morning at 9:00 AM IST. Add{' '}
        <code>FIREBASE_PROJECT_ID</code> + your Vidya Library WhatsApp Cloud API secrets (
        <code>WHATSAPP_PHONE_NUMBER_ID</code> &amp; <code>WHATSAPP_ACCESS_TOKEN</code> or{' '}
        <code>WHATSAPP_WEBHOOK_URL</code>) and/or <code>RESEND_API_KEY</code> in GitHub Secrets — the system will automatically remind expiring students every day!
      </div>
    </div>
  );
}

function SettingsTabPanel({ settings, onSaved, onExport }) {
  const [enableQr, setEnableQr] = useState(Boolean(settings.enableQrPaymentStep));
  const [qrDataUrl, setQrDataUrl] = useState(settings.qrCodeDataUrl || '');
  const [upiId, setUpiId] = useState(settings.upiId || '9999893075@ptyes');
  const [upiPayeeName, setUpiPayeeName] = useState(settings.upiPayeeName || 'Vidya Library');
  const [totalSeats, setTotalSeats] = useState(String(settings.totalSeats));
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber || '');
  const [plans, setPlans] = useState(settings.plans);
  const [saving, setSaving] = useState(false);
  const [qrError, setQrError] = useState('');
  const [newLoginPw, setNewLoginPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState('');

  const sampleDynamicQr = resolveStudentQrImage(
    { regId: 'SAMPLE', name: 'Vidya Library' },
    { ...settings, upiId, upiPayeeName },
    plans[0]?.price || 1199
  );

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrError('');
    try {
      const resized = await compressImageFile(file, {
        maxDim: 500,
        quality: 0.92,
        mimeType: 'image/png',
      });
      setQrDataUrl(resized);
    } catch (err) {
      setQrError(err?.message || 'Unable to process image.');
    }
  };

  const updatePlanField = (idx, key, val) => {
    setPlans((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [key]: key === 'name' ? val : Number(val) || 0 } : p))
    );
  };

  const monthlyPlan = plans.find((p) => p.id === 'monthly') || plans[0];

  const updateMonthlyShiftPrice = (shiftLabel, val) => {
    const numVal = Math.max(0, Number(val) || 0);
    setPlans((prev) =>
      prev.map((p) =>
        p.id === monthlyPlan?.id
          ? {
              ...p,
              shiftPrices: {
                ...(p.shiftPrices || {}),
                [shiftLabel]: numVal,
              },
            }
          : p
      )
    );
  };

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateLibrarySettings({
        enableQrPaymentStep: enableQr,
        qrCodeDataUrl: qrDataUrl,
        upiId: upiId.trim(),
        upiPayeeName: upiPayeeName.trim() || 'Vidya Library',
        totalSeats: Math.max(1, Math.min(200, Number(totalSeats) || 85)),
        whatsappNumber: whatsappNumber.replace(/\D/g, ''),
        plans,
      });
      onSaved('QR code & library settings saved!');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeLoginPassword = async () => {
    setPwMsg('');
    setPwSaving(true);
    try {
      await changeLibraryAdminPassword(newLoginPw);
      setNewLoginPw('');
      setPwMsg('Admin login password updated in Firebase Auth!');
      onSaved('Admin login password updated securely!');
    } catch (err) {
      setPwMsg(err?.message || 'Unable to update login password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleClearStudents = async () => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Clear all student records from storage? Settings and QR code will be kept.')
    ) {
      return;
    }
    await resetDemoData();
    onSaved('All student records cleared.');
  };

  return (
    <form onSubmit={handleSaveAll} className="lms-settings-grid">
      {/* QR Code Card */}
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              Payment QR Code &amp; Registration Step
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Upload your UPI / Bank QR image or toggle the QR payment step ON/OFF.
            </p>
          </div>
        </div>

        <label
          htmlFor="set-enable-qr"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--off-white)',
            border: '1px solid var(--border)',
            marginBottom: 16,
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <input
            id="set-enable-qr"
            name="enableQr"
            type="checkbox"
            checked={enableQr}
            onChange={(e) => setEnableQr(e.target.checked)}
            style={{ width: 17, height: 17, accentColor: 'var(--library-color)' }}
          />
          Show QR Payment Step on Student Registration Form
        </label>

        {qrError && <div className="lms-error">{qrError}</div>}

        <div className="lms-form-grid" style={{ marginBottom: 16 }}>
          <div className="lms-field">
            <label htmlFor="set-upi-id">UPI ID (Auto-generates Exact-Amount QR per Student)</label>
            <input
              id="set-upi-id"
              name="upiId"
              type="text"
              placeholder="e.g. 9999893075@ptyes"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
            />
          </div>
          <div className="lms-field">
            <label htmlFor="set-upi-payee">UPI Payee Name (Shown in GPay / PhonePe)</label>
            <input
              id="set-upi-payee"
              name="upiPayeeName"
              type="text"
              placeholder="Vidya Library"
              value={upiPayeeName}
              onChange={(e) => setUpiPayeeName(e.target.value)}
            />
          </div>
        </div>

        <div className="lms-qr-box">
          {upiId.trim() && sampleDynamicQr.qrUrl ? (
            <>
              <img
                src={sampleDynamicQr.qrUrl}
                alt="Live Dynamic UPI QR Preview"
                className="lms-qr-img"
              />
              <p style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>
                Live Dynamic UPI QR Active ({upiId.trim()} · Sample ₹{plans[0]?.price || 1199})
              </p>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                Every student automatically gets a custom QR locked to their exact plan/custom fee.
              </p>
            </>
          ) : qrDataUrl ? (
            <>
              <img src={qrDataUrl} alt="Uploaded Owner QR" className="lms-qr-img" />
              <button
                type="button"
                className="lms-btn lms-btn-outline lms-btn-sm"
                onClick={() => setQrDataUrl('')}
              >
                Remove Static QR Image
              </button>
            </>
          ) : (
            <div style={{ padding: '12px 0' }}>
              <QrCode size={42} color="var(--text-muted)" style={{ marginBottom: 6 }} />
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Enter your UPI ID above or upload a static QR image below.
              </p>
            </div>
          )}
        </div>

        <div className="lms-field">
          <label htmlFor="set-backup-qr">Optional Backup Static QR Image (PNG / JPG)</label>
          <label
            htmlFor="set-backup-qr"
            className="lms-btn lms-btn-outline"
            style={{ width: '100%', cursor: 'pointer' }}
          >
            <Upload size={15} /> {qrDataUrl ? 'Replace Static QR Image' : 'Upload Static QR Image'}
            <input
              id="set-backup-qr"
              name="backupQr"
              type="file"
              accept="image/*"
              onChange={handleQrUpload}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>

      {/* Plans & General Settings Card */}
      <div className="lms-card">
        <div className="lms-card-header">
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              Plans, Seats &amp; Security
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Prices update automatically on both Registration Form and Dashboard.
            </p>
          </div>
        </div>

        <div className="lms-form-grid" style={{ marginBottom: 14 }}>
          <div className="lms-field">
            <label htmlFor="set-total-seats">Total Library Seats</label>
            <input
              id="set-total-seats"
              name="totalSeats"
              type="number"
              min="1"
              max="200"
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
            />
          </div>
          <div className="lms-field">
            <label htmlFor="set-owner-wa">Owner WhatsApp (with 91)</label>
            <input
              id="set-owner-wa"
              name="ownerWhatsapp"
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
            />
          </div>
          <div className="lms-field lms-form-full">
            <label htmlFor="set-new-pw">Change Admin Login Password (Firebase Auth · min 6 chars)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                id="set-new-pw"
                name="newAdminPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Enter new login password"
                value={newLoginPw}
                onChange={(e) => {
                  setPwMsg('');
                  setNewLoginPw(e.target.value);
                }}
                style={{ flex: 1, minWidth: 200 }}
              />
              <button
                type="button"
                className="lms-btn lms-btn-outline lms-btn-sm"
                onClick={handleChangeLoginPassword}
                disabled={pwSaving || newLoginPw.length < 6}
              >
                <KeyRound size={14} /> {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
            {pwMsg && (
              <p
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  marginTop: 6,
                  color: pwMsg.includes('updated') ? '#166534' : '#b91c1c',
                }}
              >
                {pwMsg}
              </p>
            )}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <span style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
            Membership Plans &amp; Fees (₹)
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {plans.map((p, idx) => (
              <div
                key={p.id}
                className="lms-plan-edit-row"
              >
                <input
                  id={`plan-name-${p.id}`}
                  name={`planName-${p.id}`}
                  aria-label={`${p.name} label`}
                  type="text"
                  value={p.name}
                  onChange={(e) => updatePlanField(idx, 'name', e.target.value)}
                  style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
                />
                <input
                  id={`plan-days-${p.id}`}
                  name={`planDays-${p.id}`}
                  aria-label={`${p.name} duration in days`}
                  type="number"
                  value={p.durationDays}
                  onChange={(e) => updatePlanField(idx, 'durationDays', e.target.value)}
                  title="Duration in days"
                  style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
                />
                <input
                  id={`plan-price-${p.id}`}
                  name={`planPrice-${p.id}`}
                  aria-label={`${p.name} price in INR`}
                  type="number"
                  value={p.price}
                  onChange={(e) => updatePlanField(idx, 'price', e.target.value)}
                  title="Fee in INR"
                  style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
                />
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <span style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
            Monthly Shift-Wise Actual Fees (₹) — Online form automatically adds +₹200 coupon buffer
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            {LIBRARY_SHIFT_OPTIONS.map((shiftOpt) => {
              const currentFee =
                monthlyPlan?.shiftPrices && Number(monthlyPlan.shiftPrices[shiftOpt]) > 0
                  ? monthlyPlan.shiftPrices[shiftOpt]
                  : getShiftPlanPrice(monthlyPlan, shiftOpt, { isOnlineForm: false });
              const shiftInputId = `shift-fee-${shiftOpt.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
              return (
                <div
                  key={shiftOpt}
                  style={{
                    background: 'var(--off-white)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: '8px 10px',
                  }}
                >
                  <label
                    htmlFor={shiftInputId}
                    style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-mid)', marginBottom: 4 }}
                  >
                    {shiftOpt}
                  </label>
                  <input
                    id={shiftInputId}
                    name={shiftInputId}
                    type="number"
                    min="1"
                    value={currentFee}
                    onChange={(e) => updateMonthlyShiftPrice(shiftOpt, e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      border: '1px solid var(--border)',
                      borderRadius: 6,
                      fontSize: 13,
                      fontWeight: 700,
                      background: 'var(--white)',
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="submit" className="lms-btn lms-btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
          <button type="button" className="lms-btn lms-btn-outline" onClick={onExport}>
            <Download size={15} /> Backup CSV
          </button>
          <button
            type="button"
            className="lms-btn lms-btn-outline"
            style={{ color: '#b91c1c' }}
            onClick={handleClearStudents}
          >
            <Trash2 size={15} /> Clear Student Data
          </button>
        </div>

        <div
          style={{
            marginTop: 18,
            padding: 12,
            borderRadius: 10,
            background: 'var(--off-white)',
            border: '1px solid var(--border)',
            fontSize: 12,
            color: 'var(--text-muted)',
            lineHeight: 1.55,
          }}
        >
          <strong>Sync Across Mobile &amp; Laptop (Firebase Cloud):</strong> Add your Firebase Web App keys in <code>.env</code> (see <code>.env.example</code>) and enable Firestore + Email/Password Auth in Firebase Console. Until then, Local Mode works immediately in this browser.
        </div>
      </div>
    </form>
  );
}

function StudentActionModal({
  modal,
  settings,
  occupiedSeats,
  seatLabels,
  onClose,
  onDone,
}) {
  const st = modal.student || {};
  const defaultPlan = findPlan(settings, st.planId || settings.plans[0].id);

  const [name, setName] = useState(st.name || '');
  const [phone, setPhone] = useState(st.phone || '');
  const [email, setEmail] = useState(st.email || '');
  const [course, setCourse] = useState(st.course || 'UPSC Aspirant');
  const [shift, setShift] = useState(st.shift || LIBRARY_SHIFT_OPTIONS[0]);
  const [planId, setPlanId] = useState(defaultPlan.id);
  const [seatNumber, setSeatNumber] = useState(
    modal.presetSeat || st.seatNumber || st.previousSeat || ''
  );
  const [startDate, setStartDate] = useState(st.startDate || getTodayISO());
  const [expiryDate, setExpiryDate] = useState(
    st.expiryDate || addDaysISO(getTodayISO(), defaultPlan.durationDays)
  );
  const verifiedApproveFee = st.isSecurityFlagged ? st.expectedFee : st.planPrice;
  const [customFee, setCustomFee] = useState(() => {
    if (modal.type === 'walkin') {
      return String(getShiftPlanPrice(defaultPlan, st.shift || LIBRARY_SHIFT_OPTIONS[0], { isOnlineForm: false }));
    }
    if (modal.type === 'approve') {
      return String(verifiedApproveFee || defaultPlan.price);
    }
    return String(st.planPrice || defaultPlan.price);
  });
  const hasPaymentProof = Boolean(st.utr || st.paymentScreenshot);
  const rawModeLower = String(st.paymentMode || '').toLowerCase();
  const normalizedInitialMode =
    rawModeLower.includes('cash') || rawModeLower.includes('counter') || rawModeLower.includes('desk')
      ? 'Cash / Counter'
      : 'QR / UPI';

  const [amountPaid, setAmountPaid] = useState(() => {
    if (modal.type === 'approve') {
      return rawModeLower.includes('qr') && hasPaymentProof
        ? String(verifiedApproveFee || defaultPlan.price)
        : '0';
    }
    if (modal.type === 'edit') {
      return String(st.lastPaymentAmount ?? st.totalPaid ?? 0);
    }
    if (modal.type === 'walkin') {
      return String(getShiftPlanPrice(defaultPlan, st.shift || LIBRARY_SHIFT_OPTIONS[0], { isOnlineForm: false }));
    }
    return String(st.planPrice || defaultPlan.price);
  });
  const [paymentMode, setPaymentMode] = useState(normalizedInitialMode);
  const [utr, setUtr] = useState(st.utr || '');
  const [lockerRequired, setLockerRequired] = useState(Boolean(st.lockerRequired));
  const [studentPhoto, setStudentPhoto] = useState(st.studentPhoto || '');
  const [aadhaarFrontPhoto, setAadhaarFrontPhoto] = useState(st.aadhaarFrontPhoto || '');
  const [aadhaarBackPhoto, setAadhaarBackPhoto] = useState(st.aadhaarBackPhoto || '');
  const [kycPreviews, setKycPreviews] = useState({
    studentPhoto: '',
    aadhaarFrontPhoto: '',
    aadhaarBackPhoto: '',
  });
  const [editablePayments, setEditablePayments] = useState(() =>
    Array.isArray(st.payments) ? [...st.payments] : []
  );
  const [replaceAllPayments, setReplaceAllPayments] = useState(true);
  const canAdjustInsteadOfRenew =
    modal.type === 'renew' &&
    (st.daysRemaining ?? 0) > 5 &&
    Array.isArray(st.payments) &&
    st.payments.length > 0;
  const [renewActionMode, setRenewActionMode] = useState(() =>
    canAdjustInsteadOfRenew ? 'adjust_current' : 'add_renewal'
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleKycChange = (field, storedUrl, previewUrl) => {
    setErr('');
    if (field === 'studentPhoto') setStudentPhoto(storedUrl);
    else if (field === 'aadhaarFrontPhoto') setAadhaarFrontPhoto(storedUrl);
    else if (field === 'aadhaarBackPhoto') setAadhaarBackPhoto(storedUrl);
    setKycPreviews((prev) => ({ ...prev, [field]: previewUrl || '' }));
  };

  const cleanupReplacedKycBlobs = async () => {
    const oldUrls = [st.studentPhoto, st.aadhaarFrontPhoto, st.aadhaarBackPhoto];
    const currentSet = new Set([studentPhoto, aadhaarFrontPhoto, aadhaarBackPhoto]);
    const removed = oldUrls.filter((u) => u && !currentSet.has(u));
    if (removed.length > 0) {
      const token = await getLibraryAdminToken();
      await deleteRemoteBlobUrls(removed, token);
    }
  };

  const handleRemovePaymentEntry = (idx) => {
    const next = editablePayments.filter((_, i) => i !== idx);
    setEditablePayments(next);
    const nextLast = next.length > 0 ? next[next.length - 1] : null;
    setAmountPaid(String(nextLast ? Number(nextLast.amount) || 0 : 0));
  };

  const handlePlanSelect = (nextPlanId) => {
    const plan = findPlan(settings, nextPlanId);
    setPlanId(plan.id);
    const lockerExtra = lockerRequired ? LOCKER_FEE : 0;
    const targetFee =
      modal.type === 'walkin'
        ? getShiftPlanPrice(plan, shift, { isOnlineForm: false }) + lockerExtra
        : plan.price + lockerExtra;
    setCustomFee(String(targetFee));
    setAmountPaid(String(targetFee));
    if (modal.type === 'walkin') {
      setExpiryDate(addDaysISO(startDate, plan.durationDays));
    }
  };

  const handleWalkinShiftChange = (nextShift) => {
    setShift(nextShift);
    if (modal.type === 'walkin') {
      const plan = findPlan(settings, planId);
      const nextFee =
        getShiftPlanPrice(plan, nextShift, { isOnlineForm: false }) +
        (lockerRequired ? LOCKER_FEE : 0);
      setCustomFee(String(nextFee));
      setAmountPaid(String(nextFee));
    }
  };

  const handleLockerToggle = (checked) => {
    if (checked === lockerRequired) return;
    setLockerRequired(checked);
    const delta = checked ? LOCKER_FEE : -LOCKER_FEE;
    const nextFee = Math.max(1, (Number(customFee) || 0) + delta);
    setCustomFee(String(nextFee));
    if (modal.type === 'walkin' || modal.type === 'edit') {
      setAmountPaid(String(Math.max(0, (Number(amountPaid) || 0) + delta)));
    } else if (modal.type === 'approve' && Number(amountPaid) > 0) {
      setAmountPaid(String(Math.max(0, (Number(amountPaid) || 0) + delta)));
    }
  };

  const handleCustomFeeChange = (nextVal) => {
    setCustomFee(nextVal);
    if (modal.type === 'walkin' || modal.type === 'renew' || modal.type === 'edit') {
      setAmountPaid(nextVal);
    } else if (modal.type === 'approve' && Number(amountPaid) > 0) {
      setAmountPaid(nextVal);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setSaving(true);
    try {
      if (modal.type === 'walkin') {
        if (!name.trim() || phone.replace(/\D/g, '').length < 10) {
          throw new Error('Please enter student name and valid 10-digit mobile.');
        }
        await createWalkInStudent({
          name,
          phone,
          email,
          course,
          shift,
          planId,
          seatNumber,
          startDate,
          expiryDate,
          customFee,
          amountPaid,
          paymentMode,
          utr,
          lockerRequired,
          studentPhoto,
          aadhaarFrontPhoto,
          aadhaarBackPhoto,
        });
        onDone(`Walk-in student ${name} added and activated.`);
      } else if (modal.type === 'approve') {
        await approveStudentRegistration(st.id, {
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
        });
        await cleanupReplacedKycBlobs();
        onDone(`${st.name} approved and seat ${seatNumber || 'assigned'} activated!`);
      } else if (modal.type === 'renew') {
        if (renewActionMode === 'adjust_current') {
          await updateStudentDetails(st.id, {
            planPrice: Number(customFee) > 0 ? Number(customFee) : st.planPrice,
            adjustedCyclePaid: amountPaid,
            replaceAllPayments: true,
            paymentMode,
          });
          onDone(`Adjusted current cycle fee for ${st.name} to ₹${amountPaid} (no duplicate entry).`);
        } else {
          const updated = await renewStudentSubscription(st.id, {
            planId,
            customFee,
            amountPaid,
            paymentMode,
          });
          onDone(`${st.name} renewed till ${updated.formattedExpiryDate}!`);
        }
      } else if (modal.type === 'edit') {
        await updateStudentDetails(st.id, {
          name,
          phone,
          email,
          course,
          shift,
          seatNumber,
          startDate,
          expiryDate,
          lockerRequired,
          lockerFee: lockerRequired ? LOCKER_FEE : 0,
          planPrice: Number(customFee) > 0 ? Number(customFee) : st.planPrice,
          paymentsOverride: editablePayments,
          adjustedCyclePaid: amountPaid,
          replaceAllPayments,
          paymentMode,
          studentPhoto,
          aadhaarFrontPhoto,
          aadhaarBackPhoto,
        });
        await cleanupReplacedKycBlobs();
        onDone(`Updated details & KYC for ${name}.`);
      } else if (modal.type === 'rejoin') {
        await rejoinLibraryStudent(st.id, {
          seatNumber,
          planId,
          amountPaid,
          paymentMode,
        });
        onDone(`${st.name} reactivated!`);
      }
    } catch (error) {
      setErr(error?.message || 'Action failed.');
    } finally {
      setSaving(false);
    }
  };

  const titles = {
    walkin: 'Add Walk-in Student',
    approve: `Approve Registration: ${st.name}`,
    renew: `Renew Membership: ${st.name}`,
    edit: `Edit Student: ${st.name}`,
    rejoin: `Rejoin Library: ${st.name}`,
  };

  const availableSeatOptions = seatLabels.filter(
    (s) => !occupiedSeats[s] || occupiedSeats[s].id === st.id
  );

  const isWideModal = ['walkin', 'edit', 'approve'].includes(modal.type);

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div
        className={`lms-modal ${isWideModal ? 'lms-modal-wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
            {titles[modal.type]}
          </h3>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={20} />
          </button>
        </div>

        {err && <div className="lms-error">{err}</div>}

        {modal.type === 'approve' && (
          <div
            style={{
              background: hasPaymentProof ? '#f0fdf4' : '#fffbeb',
              border: hasPaymentProof ? '1px solid #bbf7d0' : '1px solid #fcd34d',
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
              fontSize: 12,
              lineHeight: 1.5,
            }}
          >
            {st.isSecurityFlagged && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '8px 10px', borderRadius: 8, marginBottom: 8, fontWeight: 700 }}>
                ⚠ Security Warning: Submitted fee/expiry did not match official shift rate (Submitted: ₹{st.planPrice}). Auto-corrected to official rate: ₹{st.expectedFee}.
              </div>
            )}
            <div>
              <strong>Student Selected:</strong> {st.paymentMode || 'Desk / Counter'}
              {st.claimedAmount ? ` · Claimed ₹${st.claimedAmount}` : ''}
              {st.utr ? ` · UTR: ${st.utr}` : ''}
            </div>
            {!hasPaymentProof && (
              <div style={{ color: '#92400e', marginTop: 4 }}>
                No QR payment proof attached — Amount Received defaults to <strong>₹0</strong> unless you collected Cash / verified payment right now.
              </div>
            )}
            {st.paymentScreenshot && (
              <div style={{ marginTop: 8 }}>
                <KycImage
                  src={st.paymentScreenshot}
                  alt="Student payment proof"
                  style={{ maxHeight: 170, borderRadius: 8, border: '1px solid var(--border)' }}
                />
              </div>
            )}
          </div>
        )}

        {canAdjustInsteadOfRenew && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
              fontSize: 12,
            }}
          >
            <div style={{ fontWeight: 700, color: '#92400e', marginBottom: 8 }}>
              Student still has {st.daysRemaining} days left (already paid ₹{st.totalPaid}). What do you want to do?
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="radio"
                  name="renewActionMode"
                  checked={renewActionMode === 'adjust_current'}
                  onChange={() => setRenewActionMode('adjust_current')}
                  style={{ accentColor: 'var(--library-color)' }}
                />
                Adjust Current Month Fee (Replace ₹{st.totalPaid} with ₹{amountPaid || 0} — Do NOT add twice)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="radio"
                  name="renewActionMode"
                  checked={renewActionMode === 'add_renewal'}
                  onChange={() => setRenewActionMode('add_renewal')}
                  style={{ accentColor: 'var(--library-color)' }}
                />
                Add Next Month Renewal (+₹{amountPaid || 0} new payment &amp; extend validity)
              </label>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="lms-form-grid">
            {(modal.type === 'walkin' || modal.type === 'edit') && (
              <>
                <div className="lms-field">
                  <label htmlFor="modal-stu-name">Full Name *</label>
                  <input id="modal-stu-name" name="name" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="lms-field">
                  <label htmlFor="modal-stu-phone">Mobile Number *</label>
                  <input id="modal-stu-phone" name="phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </div>
                <div className="lms-field">
                  <label htmlFor="modal-stu-email">Email</label>
                  <input id="modal-stu-email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="lms-field">
                  <label htmlFor="modal-stu-course">Exam / Course</label>
                  <select id="modal-stu-course" name="course" value={course} onChange={(e) => setCourse(e.target.value)}>
                    <option>UPSC Aspirant</option>
                    <option>SSC / Banking</option>
                    <option>College Student</option>
                    <option>CA / Medical / Other</option>
                    <option>Working Professional</option>
                  </select>
                </div>
                <div className="lms-field">
                  <label htmlFor="modal-stu-shift">Shift</label>
                  <select id="modal-stu-shift" name="shift" value={shift} onChange={(e) => handleWalkinShiftChange(e.target.value)}>
                    {LIBRARY_SHIFT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    {shift && !LIBRARY_SHIFT_OPTIONS.includes(shift) && (
                      <option value={shift}>{shift}</option>
                    )}
                  </select>
                </div>
              </>
            )}

            {modal.type !== 'edit' && (
              <div className="lms-field">
                <label htmlFor="modal-stu-plan">Membership Plan</label>
                <select id="modal-stu-plan" name="planId" value={planId} onChange={(e) => handlePlanSelect(e.target.value)}>
                  {settings.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — ₹
                      {modal.type === 'walkin'
                        ? getShiftPlanPrice(p, shift, { isOnlineForm: false })
                        : p.price}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {modal.type !== 'renew' && (
              <div className="lms-field">
                <label htmlFor="modal-stu-seat">Seat Assignment</label>
                <select id="modal-stu-seat" name="seatNumber" value={seatNumber} onChange={(e) => setSeatNumber(e.target.value)}>
                  <option value="">Unassigned / Floating</option>
                  {availableSeatOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(modal.type === 'walkin' || modal.type === 'approve' || modal.type === 'edit') && (
              <div className="lms-field">
                <label htmlFor="modal-stu-start">Start Date</label>
                <input
                  id="modal-stu-start"
                  name="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
            )}

            {(modal.type === 'walkin' || modal.type === 'edit') && (
              <div className="lms-field">
                <label htmlFor="modal-stu-expiry">Expiry Date</label>
                <input
                  id="modal-stu-expiry"
                  name="expiryDate"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
            )}

            <div className="lms-field">
              <label htmlFor="modal-stu-customfee">Student Fee Amount (₹) — Admin Custom</label>
              <input
                id="modal-stu-customfee"
                name="customFee"
                type="number"
                min="1"
                value={customFee}
                onChange={(e) => handleCustomFeeChange(e.target.value)}
              />
            </div>

            <div className="lms-field">
              <label htmlFor="modal-stu-paid">
                {modal.type === 'edit'
                  ? 'Actual Amount Paid in Current Cycle (₹)'
                  : 'Amount Received Now (₹)'}
              </label>
              <input
                id="modal-stu-paid"
                name="amountPaid"
                type="number"
                min="0"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
              />
            </div>

            <div className="lms-field">
              <label htmlFor="modal-stu-paymode">Payment Mode</label>
              <select id="modal-stu-paymode" name="paymentMode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                <option value="QR / UPI">QR / UPI (Direct to Owner Bank)</option>
                <option value="Cash / Counter">Cash / Counter (Desk Collection)</option>
              </select>
            </div>

            {modal.type === 'approve' && (
              <div className="lms-field lms-form-full">
                <label htmlFor="modal-stu-utr">UTR / Payment Reference (if UPI)</label>
                <input id="modal-stu-utr" name="utr" value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="Optional UTR number" />
              </div>
            )}

            {(modal.type === 'walkin' || modal.type === 'edit' || modal.type === 'approve') && (
              <div
                className="lms-form-full"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: lockerRequired ? '1.5px solid #86efac' : '1px solid var(--border)',
                  background: lockerRequired ? '#f0fdf4' : 'var(--off-white)',
                }}
              >
                <label
                  htmlFor="lms-admin-locker-check"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--text-dark)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    id="lms-admin-locker-check"
                    type="checkbox"
                    checked={lockerRequired}
                    onChange={(e) => handleLockerToggle(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--library-color)' }}
                  />
                  Dedicated Book Locker Facility (+ ₹{LOCKER_FEE} added in fee)
                </label>
                {lockerRequired && <span className="lms-locker-badge">Locker ✓</span>}
              </div>
            )}

            {(modal.type === 'walkin' || modal.type === 'edit' || modal.type === 'approve') && (
              <div className="lms-form-full">
                <StudentKycUploadGrid
                  compact
                  values={{ studentPhoto, aadhaarFrontPhoto, aadhaarBackPhoto }}
                  previews={kycPreviews}
                  onChangeField={handleKycChange}
                  onError={setErr}
                  title="Student Photo & Aadhaar Card (Front & Back)"
                  subtitle="Upload student photo and both sides of Aadhaar card so staff can identify & verify the student."
                />
              </div>
            )}

            {modal.type === 'edit' && editablePayments.length > 0 && (
              <div
                className="lms-form-full"
                style={{
                  background: 'var(--off-white)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 10,
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#991b1b',
                    marginBottom: 8,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={replaceAllPayments}
                    onChange={(e) => setReplaceAllPayments(e.target.checked)}
                    style={{ width: 15, height: 15, accentColor: 'var(--library-color)' }}
                  />
                  Replace total paid history with ₹{amountPaid || 0} (fixes double-added fees)
                </label>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                  Recorded Payment Entries ({editablePayments.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {editablePayments.map((p, idx) => (
                    <div
                      key={`${p.date}-${p.amount}-${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12,
                        background: 'var(--white)',
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        padding: '6px 10px',
                      }}
                    >
                      <span>
                        {p.date} · <strong>₹{p.amount}</strong> ({p.mode || 'UPI'})
                      </span>
                      <button
                        type="button"
                        className="lms-btn lms-btn-outline lms-btn-sm"
                        style={{ color: '#b91c1c', padding: '3px 8px' }}
                        onClick={() => handleRemovePaymentEntry(idx)}
                        title="Remove duplicate/wrong entry"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {modal.type === 'renew' && (
              <div className="lms-form-full" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Current expiry: <strong>{formatDateDisplay(st.expiryDate)}</strong>. Renewing extends validity cleanly by the selected plan duration.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="lms-btn lms-btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="lms-btn lms-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Confirm & Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StudentQrModal({ student, settings, onClose, onSendReminder, onSaved }) {
  const [feeInput, setFeeInput] = useState(String(student.planPrice || 1199));
  const [saving, setSaving] = useState(false);

  const effectiveAmount = Number(feeInput) > 0 ? Number(feeInput) : Number(student.planPrice) || 1199;
  const studentWithFee = { ...student, planPrice: effectiveAmount };
  const qrInfo = resolveStudentQrImage(studentWithFee, settings, effectiveAmount);

  const handleSaveFee = async () => {
    if (!(Number(feeInput) > 0)) return;
    setSaving(true);
    try {
      await updateStudentDetails(student.id, { planPrice: Number(feeInput) });
      onSaved(`Custom fee ₹${feeInput} saved for ${student.name}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div className="lms-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20 }}>
              Payment QR: {student.name}
            </h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {student.regId} · Seat {student.seatNumber || 'Counter'} · {student.planName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="lms-field" style={{ marginBottom: 14 }}>
          <label htmlFor="qr-modal-fee">Custom / Monthly Fee Amount (₹)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="qr-modal-fee"
              name="qrFee"
              type="number"
              min="1"
              value={feeInput}
              onChange={(e) => setFeeInput(e.target.value)}
            />
            <button
              type="button"
              className="lms-btn lms-btn-outline lms-btn-sm"
              disabled={saving}
              onClick={handleSaveFee}
            >
              {saving ? 'Saving...' : 'Save Fee'}
            </button>
          </div>
        </div>

        <div className="lms-qr-box">
          {qrInfo.qrUrl ? (
            <>
              <img
                src={qrInfo.qrUrl}
                alt={`UPI QR for ${student.name}`}
                className="lms-qr-img"
              />
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-dark)' }}>
                Exact Payable: ₹{effectiveAmount}
              </p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                UPI ID: <strong>{qrInfo.upiId || settings.upiId}</strong> ({qrInfo.payeeName})
              </p>
            </>
          ) : (
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Configure a UPI ID in Settings to generate dynamic QR codes.
            </p>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {qrInfo.qrUrl && (
            <a
              href={qrInfo.qrUrl}
              target="_blank"
              rel="noreferrer"
              className="lms-btn lms-btn-outline lms-btn-sm"
            >
              <ExternalLink size={14} /> Open QR Image
            </a>
          )}
          <button
            type="button"
            className="lms-btn lms-btn-green lms-btn-sm"
            onClick={() => onSendReminder(studentWithFee)}
          >
            <Send size={14} /> Send Reminder + QR on WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}

function StudentDocsPreviewModal({ student, onClose, onEditDocs }) {
  const paymentProofSrc = student.pendingRenewalScreenshot || student.paymentScreenshot || '';
  const docs = [
    { key: 'studentPhoto', title: 'Student Photo (Identity)', src: student.studentPhoto },
    { key: 'aadhaarFrontPhoto', title: 'Aadhaar Card — Front Side', src: student.aadhaarFrontPhoto },
    { key: 'aadhaarBackPhoto', title: 'Aadhaar Card — Back Side', src: student.aadhaarBackPhoto },
    {
      key: 'paymentProof',
      title: `Payment Proof${student.pendingRenewalUtr || student.utr ? ` (UTR: ${student.pendingRenewalUtr || student.utr})` : ''}`,
      src: paymentProofSrc,
    },
  ].filter((d) => Boolean(d.src));

  return (
    <div className="lms-modal-backdrop" onClick={onClose}>
      <div className="lms-modal lms-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>Student Identity &amp; Documents: {student.name}</span>
              {student.lockerRequired && <span className="lms-locker-badge">Locker ✓</span>}
            </h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {student.regId} · {student.phone} · Seat {student.seatNumber || 'Unassigned'} · {student.shift}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={20} />
          </button>
        </div>

        {docs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 28, background: 'var(--off-white)', borderRadius: 12, border: '1px solid var(--border)' }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
              No Student Photo or Aadhaar Card uploaded yet for {student.name}.
            </p>
            <button type="button" className="lms-btn lms-btn-primary lms-btn-sm" onClick={onEditDocs}>
              <Upload size={14} /> Upload Photo &amp; Aadhaar Now
            </button>
          </div>
        ) : (
          <div className="lms-docs-preview-grid">
            {docs.map((item) => (
              <div key={item.key} className="lms-doc-preview-card">
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-dark)' }}>
                  {item.title}
                </div>
                <KycImage src={item.src} alt={`${student.name} - ${item.title}`} />
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {[student.studentPhoto, student.aadhaarFrontPhoto, student.aadhaarBackPhoto].filter(Boolean).length}/3 KYC documents attached
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="lms-btn lms-btn-outline lms-btn-sm" onClick={onEditDocs}>
              <Edit3 size={13} /> Upload / Update Docs
            </button>
            <button type="button" className="lms-btn lms-btn-primary lms-btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
