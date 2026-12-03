import { useEffect, useState } from 'react';
import { LogOut, MonitorSmartphone, ShieldAlert } from 'lucide-react';
import {
  MAX_ADMIN_DEVICES,
  formatAuditDateTimeIST,
  revokeAdminSession,
  revokeAllOtherAdminSessions,
  subscribeAdminSessions,
} from '../services/libraryStore';

export default function AdminDevicesCard({ onNotify }) {
  const [sessionState, setSessionState] = useState({
    activeSessions: [],
    currentSessionId: '',
    maxDevices: MAX_ADMIN_DEVICES,
    rulesPending: false,
  });
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    const unsub = subscribeAdminSessions((snap) => setSessionState(snap));
    return () => unsub();
  }, []);

  const { activeSessions, currentSessionId, maxDevices, rulesPending } = sessionState;
  const otherCount = activeSessions.filter((s) => s.id !== currentSessionId).length;

  const handleForceLogout = async (sess) => {
    setBusyId(sess.id);
    try {
      await revokeAdminSession(sess.id);
      if (onNotify) onNotify(`Force logged out ${sess.deviceLabel || 'remote device'}.`);
    } finally {
      setBusyId('');
    }
  };

  const handleLogoutOthers = async () => {
    setBusyId('ALL_OTHERS');
    try {
      const count = await revokeAllOtherAdminSessions();
      if (onNotify) onNotify(`Logged out ${count} other active device(s).`);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div
      style={{
        background: 'var(--off-white)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: 16,
        marginBottom: 18,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 12,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <MonitorSmartphone size={17} color="var(--text-dark)" />
            <strong style={{ fontSize: 15, color: 'var(--text-dark)' }}>
              Active Logged-In Devices ({activeSessions.length} / {maxDevices} Max)
            </strong>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            Agar {maxDevices} se zyada devices par login hota hai, to sabse purana device automatically logout ho jata hai aur audit log mein alert aata hai.
          </p>
        </div>

        {otherCount > 0 && (
          <button
            type="button"
            className="lms-btn lms-btn-outline lms-btn-sm"
            style={{ color: '#b91c1c', borderColor: '#fecaca' }}
            disabled={busyId === 'ALL_OTHERS'}
            onClick={handleLogoutOthers}
          >
            <LogOut size={13} />
            {busyId === 'ALL_OTHERS' ? 'Logging out...' : `Logout All Other (${otherCount})`}
          </button>
        )}
      </div>

      {rulesPending ? (
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            color: '#92400e',
            borderRadius: 8,
            padding: '10px 12px',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ShieldAlert size={15} />
          <span>
            Live 3-device session lock activate karne ke liye Firebase Console → Firestore Rules mein updated <code>firestore.rules</code> (jisme <code>admin_sessions</code> rule hai) Publish kar dein.
          </span>
        </div>
      ) : activeSessions.length === 0 ? (
        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          Session sync ho raha hai...
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {activeSessions.map((sess) => {
            const isCurrent = sess.id === currentSessionId;
            return (
              <div
                key={sess.id}
                className="lms-reminder-row"
                style={{
                  background: '#ffffff',
                  borderColor: isCurrent ? '#86efac' : 'var(--border)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13 }}>{sess.deviceLabel || 'Admin Browser'}</strong>
                    {isCurrent && (
                      <span className="lms-badge lms-badge-active">This Device</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                    Login: <strong>{formatAuditDateTimeIST(sess.loginAt)}</strong> · Last Active:{' '}
                    {formatAuditDateTimeIST(sess.lastSeenAt)}
                  </div>
                </div>

                {!isCurrent && (
                  <button
                    type="button"
                    className="lms-btn lms-btn-outline lms-btn-sm"
                    style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                    disabled={busyId === sess.id}
                    onClick={() => handleForceLogout(sess)}
                  >
                    <LogOut size={13} />
                    {busyId === sess.id ? 'Revoking...' : 'Force Logout'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
