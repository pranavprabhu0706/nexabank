// src/pages/staff/AccountRequestsPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { getAllRequests, approveAccountRequest, holdAccountRequest, rejectAccountRequest } from '../../services/accountService.js';
import { formatCurrency } from '../../utils/currency.js';
import styles from './AccountRequests.module.css';

export default function AccountRequestsPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [selectedReq, setSelectedReq] = useState(null);
  const [actionModal, setActionModal] = useState(null); // { type: 'hold'|'reject', req }
  const [reason, setReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');

  const loadRequests = () => {
    setLoading(true);
    getAllRequests().then(data => { setRequests(data); setLoading(false); });
  };

  useEffect(() => { loadRequests(); }, []);

  const filtered = requests.filter(r => filter === 'all' || r.status === filter);

  const handleApprove = async (req) => {
    if (!window.confirm(`Approve account for ${req.fullName}?`)) return;
    setProcessing(true);
    try {
      await approveAccountRequest(req.uid, user.uid);
      setMessage(`Account approved for ${req.fullName}`);
      setSelectedReq(null);
      loadRequests();
    } catch (err) { setMessage(`Error: ${err.message}`); }
    finally { setProcessing(false); }
  };

  const handleHoldOrReject = async () => {
    if (!reason.trim()) { alert('Please provide a reason'); return; }
    setProcessing(true);
    try {
      if (actionModal.type === 'hold') {
        await holdAccountRequest(actionModal.req.uid, user.uid, reason);
        setMessage(`Account request placed on hold for ${actionModal.req.fullName}`);
      } else {
        await rejectAccountRequest(actionModal.req.uid, user.uid, reason);
        setMessage(`Account request rejected for ${actionModal.req.fullName}`);
      }
      setActionModal(null);
      setReason('');
      setSelectedReq(null);
      loadRequests();
    } catch (err) { setMessage(`Error: ${err.message}`); }
    finally { setProcessing(false); }
  };

  const statusBadge = (s) => ({ pending: 'badge-warning', approved: 'badge-success', on_hold: 'badge-warning', rejected: 'badge-danger' }[s] || 'badge-muted');

  return (
    <Layout title="Account Requests">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {message && (
          <div className={`alert ${message.startsWith('Error') ? 'alert-danger' : 'alert-success'}`}>
            {message} <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        <div className="card">
          <div className="section-header">
            <div><div className="section-title">Account Applications</div><div className="section-subtitle">{filtered.length} requests</div></div>
            <div style={{ display: 'flex', gap: 4, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: 3 }}>
              {['all','pending','on_hold','approved','rejected'].map(f => (
                <button key={f} onClick={() => setFilter(f)} style={{
                  padding: '6px 14px', borderRadius: 7, border: 'none', fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  background: filter === f ? 'var(--bg-card)' : 'none',
                  color: filter === f ? 'var(--gold)' : 'var(--text-muted)',
                  transition: 'all 0.2s',
                }}>
                  {f.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">⊡</div><h3>No requests</h3><p>No {filter} applications found</p></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Contact</th>
                    <th>Initial Deposit</th>
                    <th>KYC Doc</th>
                    <th>Status</th>
                    <th>Applied</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(req => (
                    <tr key={req.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{req.fullName}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>DOB: {req.dateOfBirth}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 13 }}>{req.email}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{req.phone}</div>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--gold)' }}>{formatCurrency(req.initialDepositPaise)}</td>
                      <td>
                        <div style={{ fontSize: 13 }}>{req.kycDocType?.toUpperCase()}</div>
                        <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{req.kycDocNumber}</div>
                      </td>
                      <td><span className={`badge ${statusBadge(req.status)}`}>{req.status.replace('_',' ')}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {req.createdAt?.toDate ? req.createdAt.toDate().toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button className="btn btn-sm" style={{ background: 'none', border: 'none', color: 'var(--info)', cursor: 'pointer', fontSize: 12 }}
                            onClick={() => setSelectedReq(req)}>View</button>
                          {(req.status === 'pending' || req.status === 'on_hold') && (
                            <>
                              <button className="btn btn-success btn-sm" onClick={() => handleApprove(req)} disabled={processing}>Approve</button>
                              <button className="btn btn-warning btn-sm" onClick={() => { setActionModal({ type: 'hold', req }); setReason(''); }}>Hold</button>
                              <button className="btn btn-danger btn-sm" onClick={() => { setActionModal({ type: 'reject', req }); setReason(''); }}>Reject</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Detail modal */}
        {selectedReq && (
          <div className="modal-overlay" onClick={() => setSelectedReq(null)}>
            <div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div><h3>Application Details</h3><p style={{ fontSize: 13, marginTop: 4 }}>ID: {selectedReq.requestId}</p></div>
                <button className="modal-close" onClick={() => setSelectedReq(null)}>✕</button>
              </div>
              <div className={styles.detailGrid}>
                {[
                  { label: 'Full Name', value: selectedReq.fullName },
                  { label: 'Email', value: selectedReq.email },
                  { label: 'Phone', value: selectedReq.phone },
                  { label: 'Date of Birth', value: selectedReq.dateOfBirth },
                  { label: 'Address', value: selectedReq.address },
                  { label: 'Initial Deposit', value: formatCurrency(selectedReq.initialDepositPaise) },
                  { label: 'KYC Doc Type', value: selectedReq.kycDocType?.toUpperCase() },
                  { label: 'KYC Doc Number', value: selectedReq.kycDocNumber, mono: true },
                  { label: 'Status', value: selectedReq.status },
                  ...(selectedReq.holdReason ? [{ label: 'Hold Reason', value: selectedReq.holdReason }] : []),
                  ...(selectedReq.rejectionReason ? [{ label: 'Rejection Reason', value: selectedReq.rejectionReason }] : []),
                ].map(f => (
                  <div key={f.label} className={styles.detailRow}>
                    <span>{f.label}</span>
                    <strong style={f.mono ? { fontFamily: 'var(--font-mono)', fontSize: 12 } : {}}>{f.value || '—'}</strong>
                  </div>
                ))}
                {selectedReq.kycDocUrl && (
                  <div className={styles.detailRow}>
                    <span>KYC Document</span>
                    <a href={selectedReq.kycDocUrl} target="_blank" rel="noopener noreferrer">View ↗</a>
                  </div>
                )}
              </div>
              {(selectedReq.status === 'pending' || selectedReq.status === 'on_hold') && (
                <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
                  <button className="btn btn-success" style={{ flex: 1 }} onClick={() => handleApprove(selectedReq)} disabled={processing}>
                    {processing ? 'Processing…' : '✓ Approve'}
                  </button>
                  <button className="btn btn-warning" onClick={() => { setActionModal({ type: 'hold', req: selectedReq }); setReason(''); setSelectedReq(null); }}>Hold</button>
                  <button className="btn btn-danger" onClick={() => { setActionModal({ type: 'reject', req: selectedReq }); setReason(''); setSelectedReq(null); }}>Reject</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hold/Reject reason modal */}
        {actionModal && (
          <div className="modal-overlay" onClick={() => setActionModal(null)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{actionModal.type === 'hold' ? '⚠ Place on Hold' : '✗ Reject Application'}</h3>
                <button className="modal-close" onClick={() => setActionModal(null)}>✕</button>
              </div>
              <p style={{ marginBottom: 16 }}>
                {actionModal.type === 'hold' ? 'Explain why this application is being held:' : 'Provide a reason for rejection:'}
              </p>
              <div className="form-group">
                <label>Reason</label>
                <textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Enter reason…" rows={4} required />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setActionModal(null)}>Cancel</button>
                <button
                  className={`btn ${actionModal.type === 'hold' ? 'btn-warning' : 'btn-danger'}`}
                  style={{ flex: 1 }}
                  onClick={handleHoldOrReject}
                  disabled={processing}
                >
                  {processing ? 'Processing…' : actionModal.type === 'hold' ? 'Place on Hold' : 'Reject Application'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
