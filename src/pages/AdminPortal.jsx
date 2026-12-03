import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Eye, EyeOff, Lock, LogOut, MonitorSmartphone, ShieldAlert, ShieldCheck } from 'lucide-react';
import VidyaLogo from '../components/Logo';
import LibraryAdmin from './LibraryAdmin';
import HostelAdmin from './HostelAdmin';
import {
  ALLOWED_ADMIN_EMAIL,
  MAX_ADMIN_DEVICES,
  consumeForcedLogoutReason,
  registerAdminDeviceSession,
  sendLibraryAdminPasswordReset,
  signInLibraryAdmin,
  signOutLibraryAdmin,
  subscribeAdminSessions,
  subscribeLibraryAuth,
} from '../services/libraryStore';
import '../styles/library-lms.css';

export default function AdminPortal({ defaultModule = 'library' }) {
  const [adminUser, setAdminUser] = useState(null);
  const [activeModule, setActiveModule] = useState(defaultModule);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [securityAlert, setSecurityAlert] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [sessionInfo, setSessionInfo] = useState({
    activeSessions: [],
    maxDevices: MAX_ADMIN_DEVICES,
    rulesPending: false,
  });

  useEffect(() => {
    const unsubAuth = subscribeLibraryAuth((user) => {
      setAdminUser(user);
      if (!user) {
        const reason = consumeForcedLogoutReason();
        if (reason) setSecurityAlert(reason);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    queueMicrotask(() => {
      const qs = new URLSearchParams(window.location.search);
      const mod = qs.get('module');
      if (mod === 'hostel' || window.location.pathname === '/hostel-admin') {
        setActiveModule('hostel');
      } else if (mod === 'library') {
        setActiveModule('library');
      }
      const forced = consumeForcedLogoutReason();
      if (forced) setSecurityAlert(forced);
    });
  }, []);

  const isAuthenticated =
    Boolean(adminUser) && String(adminUser?.email || '').toLowerCase() === ALLOWED_ADMIN_EMAIL;

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    registerAdminDeviceSession({ isFreshLogin: false });
    const unsubSessions = subscribeAdminSessions((snap) => setSessionInfo(snap), {
      onForcedLogout: (msg) => setSecurityAlert(msg),
    });
    return () => unsubSessions();
  }, [isAuthenticated]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setSecurityAlert('');
    setResetNotice('');

    const now = Date.now();
    if (now < lockoutUntil) {
      const waitSec = Math.ceil((lockoutUntil - now) / 1000);
      setLoginError(`Too many failed attempts. Please wait ${waitSec}s or use Forgot Password.`);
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
        setLoginError('5 failed attempts detected. Login locked for 60 seconds for security.');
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

  const themeClass = activeModule === 'hostel' ? 'theme-hostel' : 'theme-library';

  if (!isAuthenticated) {
    return (
      <div className="lms-admin-shell">
        <Helmet bodyAttributes={{ class: themeClass }}>
          <title>Vidya Admin Portal | Library &amp; Hostel Management</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>

        <div className="lms-admin-container">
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
                  Vidya Management Portal
                </h1>
                <p style={{ fontSize: 12, color: '#fee2e2', marginTop: 4 }}>
                  Library &amp; Boys Hostel Owner Dashboard
                </p>
                <span className="lms-auth-badge">
                  <ShieldCheck size={12} /> Firebase Zero-Trust Access
                </span>
              </div>

              <div className="lms-auth-body">
                {securityAlert && (
                  <div
                    className="lms-error"
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      background: '#fef2f2',
                      border: '1px solid #fca5a5',
                      color: '#991b1b',
                    }}
                  >
                    <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{securityAlert}</span>
                  </div>
                )}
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
                      name="email"
                      type="email"
                      autoComplete="username"
                      placeholder="Enter authorized admin email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="lms-field" style={{ marginBottom: 12 }}>
                    <label htmlFor="admin-login-password">Password *</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="admin-login-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                        style={{ paddingRight: 42 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        style={{
                          position: 'absolute',
                          right: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--text-muted)',
                          padding: 4,
                        }}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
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
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#475569', fontWeight: 600 }}>
                  <ShieldCheck size={13} color="#16a34a" /> Restricted Access · Authorized Owner Only
                </div>
                <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
                  <a href="https://www.vidyagroups.in/library" style={{ fontSize: 12, color: 'var(--library-color)', fontWeight: 600 }}>
                    ← Vidya Library
                  </a>
                  <a href="https://www.vidyagroups.in/hostel" style={{ fontSize: 12, color: 'var(--hostel-color)', fontWeight: 600 }}>
                    ← Vidya Boys Hostel
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="lms-admin-shell" style={{ paddingTop: 0 }}>
      <Helmet bodyAttributes={{ class: themeClass }}>
        <title>
          {activeModule === 'hostel'
            ? 'Hostel Management Dashboard | Vidya Boys Hostel'
            : 'Library Management Dashboard | Vidya Library'}
        </title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Unified Module Switcher Top Bar */}
      <div className="vidya-portal-bar">
        <div className="vidya-portal-brand">
          <VidyaLogo size={34} variant="circle" />
          <div>
            <strong>Vidya Unified Admin</strong>
            <span>{adminUser?.email}</span>
          </div>
        </div>

        <div className="vidya-portal-switcher">
          <button
            type="button"
            className={`vidya-mod-btn ${activeModule === 'library' ? 'active library' : ''}`}
            onClick={() => setActiveModule('library')}
          >
            📚 Vidya Library
          </button>
          <button
            type="button"
            className={`vidya-mod-btn ${activeModule === 'hostel' ? 'active hostel' : ''}`}
            onClick={() => setActiveModule('hostel')}
          >
            🏠 Vidya Boys Hostel
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {!sessionInfo.rulesPending && (
            <span className="lms-badge lms-badge-active" title="Maximum 3 devices allowed at a time">
              <MonitorSmartphone size={12} style={{ marginRight: 4 }} />
              Devices: {sessionInfo.activeSessions.length}/{sessionInfo.maxDevices}
            </span>
          )}
          <button type="button" className="lms-btn lms-btn-outline lms-btn-sm" onClick={() => signOutLibraryAdmin()}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>

      {activeModule === 'hostel' ? (
        <HostelAdmin embedded />
      ) : (
        <LibraryAdmin embedded />
      )}
    </div>
  );
}
