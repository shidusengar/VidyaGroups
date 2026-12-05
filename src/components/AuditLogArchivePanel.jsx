import { useCallback, useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  History,
  Search,
} from 'lucide-react';
import {
  addDaysISO,
  exportAuditLogsToCSV,
  fetchAuditLogsByISTDate,
  fetchOlderAuditLogs,
  formatAuditDateTimeIST,
  formatDateDisplay,
  getISTDateKey,
} from '../services/libraryStore';

function getActionBadgeClass(action) {
  if (
    action === 'device_evicted' ||
    action === 'device_revoked' ||
    action === 'devices_revoked_all' ||
    action === 'delete' ||
    action === 'reset'
  ) {
    return 'lms-badge-overdue';
  }
  if (
    action === 'approve' ||
    action === 'renew' ||
    action === 'rent_collect' ||
    action === 'walkin' ||
    action === 'rejoin'
  ) {
    return 'lms-badge-active';
  }
  return 'lms-badge-pending';
}

function AuditLogTable({ logs }) {
  return (
    <div className="lms-table-wrap">
      <table className="lms-table">
        <thead>
          <tr>
            <th>Time (IST)</th>
            <th>Action</th>
            <th>Details</th>
            <th>Admin</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id}>
              <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                {formatAuditDateTimeIST(log.createdAt)}
              </td>
              <td>
                <span className={`lms-badge ${getActionBadgeClass(log.action)}`}>
                  {log.action}
                </span>
              </td>
              <td style={{ fontSize: 13 }}>{log.summary}</td>
              <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {log.adminEmail}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AuditLogArchivePanel({
  liveLogs = [],
  collectionName = 'library_audit_logs',
  moduleLabel = 'Vidya Library',
  accentColor = 'var(--library-color)',
}) {
  const [extraArchiveLogs, setExtraArchiveLogs] = useState([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [showArchiveSection, setShowArchiveSection] = useState(false);
  const [expandedDates, setExpandedDates] = useState({});

  const [selectedDateKey, setSelectedDateKey] = useState('');
  const [dateJumpLogs, setDateJumpLogs] = useState(null);
  const [loadingDateJump, setLoadingDateJump] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [fetchError, setFetchError] = useState('');

  const todayKey = getISTDateKey();
  const yesterdayKey = addDaysISO(todayKey, -1);

  const allMergedLogs = useMemo(() => {
    const byId = new Map();
    for (const log of liveLogs) {
      if (log?.id) byId.set(log.id, log);
    }
    for (const log of extraArchiveLogs) {
      if (log?.id && !byId.has(log.id)) byId.set(log.id, log);
    }
    return Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }, [liveLogs, extraArchiveLogs]);

  const availableActions = useMemo(() => {
    const set = new Set();
    const source = dateJumpLogs !== null ? dateJumpLogs : allMergedLogs;
    for (const log of source) {
      if (log.action) set.add(log.action);
    }
    return Array.from(set).sort();
  }, [allMergedLogs, dateJumpLogs]);

  const matchesFilters = useCallback(
    (log) => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(log.summary || '').toLowerCase().includes(q) ||
        String(log.action || '').toLowerCase().includes(q) ||
        String(log.adminEmail || '').toLowerCase().includes(q)
      );
    },
    [actionFilter, searchQuery]
  );

  const { todayLogs, archivedGroups, filteredTotal } = useMemo(() => {
    const filtered = allMergedLogs.filter(matchesFilters);
    const tLogs = [];
    const pastMap = new Map();

    for (const log of filtered) {
      const dk = log.dateKey || getISTDateKey(log.createdAt);
      if (dk === todayKey) {
        tLogs.push(log);
      } else {
        if (!pastMap.has(dk)) pastMap.set(dk, []);
        pastMap.get(dk).push(log);
      }
    }

    const groups = Array.from(pastMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dk, logs]) => ({ dateKey: dk, logs }));

    return {
      todayLogs: tLogs,
      archivedGroups: groups,
      filteredTotal: filtered,
    };
  }, [allMergedLogs, todayKey, matchesFilters]);

  const filteredDateJumpLogs = useMemo(() => {
    if (dateJumpLogs === null) return null;
    return dateJumpLogs.filter(matchesFilters);
  }, [dateJumpLogs, matchesFilters]);

  const oldestCreatedAt = useMemo(() => {
    if (allMergedLogs.length === 0) return '';
    return allMergedLogs[allMergedLogs.length - 1]?.createdAt || '';
  }, [allMergedLogs]);

  const handleLoadOlder = async () => {
    if (!oldestCreatedAt || loadingOlder) return;
    setLoadingOlder(true);
    setFetchError('');
    try {
      const res = await fetchOlderAuditLogs({
        collectionName,
        beforeCreatedAt: oldestCreatedAt,
        pageSize: 100,
      });
      if (res.logs.length > 0) {
        setExtraArchiveLogs((prev) => [...prev, ...res.logs]);
      }
      setHasMoreOlder(res.hasMore);
    } catch (err) {
      setFetchError(err?.message || 'Unable to load older archived logs.');
    } finally {
      setLoadingOlder(false);
    }
  };

  const handlePickDate = async (nextDate) => {
    setSelectedDateKey(nextDate);
    setFetchError('');
    if (!nextDate) {
      setDateJumpLogs(null);
      return;
    }
    setLoadingDateJump(true);
    try {
      const logs = await fetchAuditLogsByISTDate({ collectionName, dateKey: nextDate });
      setDateJumpLogs(logs);
    } catch (err) {
      setFetchError(err?.message || 'Unable to fetch logs for selected date.');
    } finally {
      setLoadingDateJump(false);
    }
  };

  const formatDayHeading = (dk) => {
    const label = formatDateDisplay(dk);
    if (dk === todayKey) return `Today · ${label}`;
    if (dk === yesterdayKey) return `Yesterday · ${label}`;
    return label;
  };

  const toggleDateGroup = (dk) => {
    setExpandedDates((prev) => ({ ...prev, [dk]: !prev[dk] }));
  };

  const idPrefix = collectionName === 'hostel_audit_logs' ? 'hms-audit' : 'lms-audit';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Permanent Storage Note */}
      <div
        style={{
          background: '#f0fdf4',
          border: '1px solid #bbf7d0',
          color: '#166534',
          borderRadius: 10,
          padding: '10px 14px',
          fontSize: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Database size={15} />
          <span>
            <strong>Permanent Cloud Archive ({moduleLabel}):</strong> Sabhi logs permanently{' '}
            <strong>Firebase Firestore</strong> (append-only, never deleted) mein date-wise store hote hain. Upar aaj ke logs dikhte hain aur purane din Archive mein safe rehte hain.
          </span>
        </div>
        <button
          type="button"
          className="lms-btn lms-btn-outline lms-btn-sm"
          onClick={() =>
            exportAuditLogsToCSV(
              filteredDateJumpLogs !== null ? filteredDateJumpLogs : filteredTotal,
              `${collectionName}`
            )
          }
        >
          <Download size={13} /> Export CSV
        </button>
      </div>

      {/* Filters & Jump to Specific Date */}
      <div
        className="lms-toolbar"
        style={{ marginBottom: 4, alignItems: 'flex-end' }}
      >
        <div className="lms-search-box" style={{ flex: '1 1 220px' }}>
          <Search size={15} className="lms-search-icon" />
          <input
            id={`${idPrefix}-search`}
            name={`${idPrefix}Search`}
            type="text"
            aria-label="Search audit log details"
            placeholder="Search name, Reg ID, seat/bed, or action..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="lms-field" style={{ minWidth: 155 }}>
          <label htmlFor={`${idPrefix}-action`}>Action Filter</label>
          <select
            id={`${idPrefix}-action`}
            name={`${idPrefix}Action`}
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="all">All Actions</option>
            {availableActions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>

        <div className="lms-field" style={{ minWidth: 165 }}>
          <label htmlFor={`${idPrefix}-date`}>Jump to Any Past Date</label>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              id={`${idPrefix}-date`}
              name={`${idPrefix}Date`}
              type="date"
              max={todayKey}
              value={selectedDateKey}
              onChange={(e) => handlePickDate(e.target.value)}
            />
            {selectedDateKey && (
              <button
                type="button"
                className="lms-btn lms-btn-outline lms-btn-sm"
                onClick={() => handlePickDate('')}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {fetchError && <div className="lms-error">{fetchError}</div>}

      {/* Selected Specific Date View OR Today + Collapsible Archive */}
      {selectedDateKey ? (
        <div
          style={{
            border: `1.5px solid ${accentColor}`,
            borderRadius: 12,
            padding: 14,
            background: '#ffffff',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: 14 }}>
              <Calendar size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {formatDayHeading(selectedDateKey)} ({filteredDateJumpLogs?.length || 0} log entries)
            </strong>
            <button
              type="button"
              className="lms-btn lms-btn-outline lms-btn-sm"
              onClick={() => handlePickDate('')}
            >
              Back to Today + Archive
            </button>
          </div>
          {loadingDateJump ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Loading Firebase records for {selectedDateKey}...</p>
          ) : !filteredDateJumpLogs || filteredDateJumpLogs.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              No audit events recorded on {formatDateDisplay(selectedDateKey)}.
            </p>
          ) : (
            <AuditLogTable logs={filteredDateJumpLogs} />
          )}
        </div>
      ) : (
        <>
          {/* Today's Activity (Open by Default) */}
          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 14,
              background: '#ffffff',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <strong style={{ fontSize: 15, color: 'var(--text-dark)' }}>
                <Calendar size={15} color={accentColor} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Today&apos;s Activity ({formatDateDisplay(todayKey)})
              </strong>
              <span className="lms-badge lms-badge-active">{todayLogs.length} today</span>
            </div>

            {todayLogs.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Aaj abhi tak koi action log nahi hua hai. Purane dinon ke records niche <strong>Archived Dates</strong> mein check karein.
              </p>
            ) : (
              <AuditLogTable logs={todayLogs} />
            )}
          </div>

          {/* Archived Previous Dates (Collapsed by Default + Show More Older Logs) */}
          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: 12,
              background: 'var(--off-white)',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setShowArchiveSection((prev) => !prev)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '12px 16px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Archive size={16} color={accentColor} />
                <strong style={{ fontSize: 14, color: 'var(--text-dark)' }}>
                  Archived Previous Dates ({archivedGroups.length} day{archivedGroups.length === 1 ? '' : 's'} loaded)
                </strong>
              </div>
              <span className="lms-btn lms-btn-outline lms-btn-sm">
                {showArchiveSection ? (
                  <>
                    <ChevronDown size={14} /> Hide Archive
                  </>
                ) : (
                  <>
                    <ChevronRight size={14} /> Show Archived Logs
                  </>
                )}
              </span>
            </button>

            {showArchiveSection && (
              <div style={{ padding: '0 14px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {archivedGroups.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                    No previous-date logs match the current filter.
                  </p>
                ) : (
                  archivedGroups.map((group) => {
                    const isOpen = Boolean(expandedDates[group.dateKey]);
                    return (
                      <div
                        key={group.dateKey}
                        style={{
                          background: '#ffffff',
                          border: '1px solid var(--border)',
                          borderRadius: 10,
                          overflow: 'hidden',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleDateGroup(group.dateKey)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: isOpen ? '#f8fafc' : '#ffffff',
                            border: 'none',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            <strong style={{ fontSize: 13 }}>{formatDayHeading(group.dateKey)}</strong>
                          </div>
                          <span className="lms-badge lms-badge-pending">
                            {group.logs.length} action{group.logs.length === 1 ? '' : 's'}
                          </span>
                        </button>
                        {isOpen && (
                          <div style={{ padding: '0 12px 12px' }}>
                            <AuditLogTable logs={group.logs} />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 4 }}>
                  {hasMoreOlder && oldestCreatedAt ? (
                    <button
                      type="button"
                      className="lms-btn lms-btn-outline lms-btn-sm"
                      disabled={loadingOlder}
                      onClick={handleLoadOlder}
                    >
                      <History size={14} />
                      {loadingOlder ? 'Loading Older Logs...' : 'Show More Older Logs (Load from Firebase)'}
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      All stored audit logs loaded.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
