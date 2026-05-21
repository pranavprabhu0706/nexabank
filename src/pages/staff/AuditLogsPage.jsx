// src/pages/staff/AuditLogsPage.jsx
import { useState, useEffect } from 'react';
import Layout from '../../components/layout/Layout.jsx';
import { getAuditLogs } from '../../services/accountService.js';

const ACTION_COLORS = {
  ACCOUNT_APPROVED: 'badge-success',
  ACCOUNT_HELD: 'badge-warning',
  ACCOUNT_REJECTED: 'badge-danger',
  ACCOUNT_FROZEN: 'badge-danger',
  ACCOUNT_UNFROZEN: 'badge-success',
  STAFF_CREATED: 'badge-info',
  BANK_REGISTERED: 'badge-gold',
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    getAuditLogs().then(data => { setLogs(data); setLoading(false); });
  }, []);

  const filtered = logs.filter(l =>
    !search ||
    l.action?.toLowerCase().includes(search.toLowerCase()) ||
    l.actorId?.toLowerCase().includes(search.toLowerCase()) ||
    l.targetUid?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout title="Audit Logs">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div className="stat-card">
          <div className="stat-label">Total Audit Events</div>
          <div className="stat-value">{logs.length}</div>
          <div className="stat-sub">Complete action history</div>
        </div>

        <div className="card">
          <div className="section-header">
            <div><div className="section-title">Audit Trail</div><div className="section-subtitle">All administrative actions</div></div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <input type="text" placeholder="Search by action, staff ID, or account…" value={search} onChange={e => setSearch(e.target.value)} style={{ width: '100%' }} />
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">⊟</div><h3>No audit logs</h3></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr><th>Action</th><th>Actor (Staff ID)</th><th>Target</th><th>Details</th><th>Timestamp</th></tr>
                </thead>
                <tbody>
                  {filtered.map(log => (
                    <tr key={log.id}>
                      <td><span className={`badge ${ACTION_COLORS[log.action] || 'badge-muted'}`}>{log.action?.replace(/_/g, ' ')}</span></td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>{log.actorId || '—'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{log.targetUid || log.targetEmail || '—'}</td>
                      <td style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 200 }}>
                        {log.reason || log.role || log.accountNumber || '—'}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
