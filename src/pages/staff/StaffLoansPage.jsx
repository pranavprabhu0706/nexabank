// src/pages/staff/StaffLoansPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { getAllLoans, updateLoanStatus } from '../../services/accountService.js';
import { formatCurrency } from '../../utils/currency.js';

export default function StaffLoansPage() {
  const { user } = useAuth();
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [processing, setProcessing] = useState(null);
  const [message, setMessage] = useState('');

  const load = () => {
    setLoading(true);
    getAllLoans().then(data => { setLoans(data); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const filtered = loans.filter(l => filter === 'all' || l.status === filter);

  const handleAction = async (loanId, status, name) => {
    if (!window.confirm(`${status.charAt(0).toUpperCase() + status.slice(1)} loan ${loanId}?`)) return;
    setProcessing(loanId);
    try {
      await updateLoanStatus(loanId, status, user.uid);
      setMessage(`Loan ${status} for ${name}`);
      load();
    } catch (err) { setMessage(`Error: ${err.message}`); }
    finally { setProcessing(null); }
  };

  const statusBadge = s => ({ pending: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger', disbursed: 'badge-gold', closed: 'badge-muted' }[s] || 'badge-muted');

  return (
    <Layout title="Loan Applications">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {message && (
          <div className={`alert ${message.startsWith('Error') ? 'alert-danger' : 'alert-success'}`}>
            {message}
            <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        <div className="card">
          <div className="section-header">
            <div><div className="section-title">Loan Applications</div><div className="section-subtitle">{filtered.length} results</div></div>
            <div style={{ display: 'flex', gap: 4, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: 3 }}>
              {['all','pending','approved','rejected','disbursed','closed'].map(f => (
                <button key={f} onClick={() => setFilter(f)} style={{
                  padding: '6px 12px', borderRadius: 7, border: 'none', fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  background: filter === f ? 'var(--bg-card)' : 'none',
                  color: filter === f ? 'var(--gold)' : 'var(--text-muted)',
                }}>{f}</button>
              ))}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">⊞</div><h3>No loans found</h3></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Loan ID</th>
                    <th>Account</th>
                    <th>Purpose</th>
                    <th>Amount</th>
                    <th>Term</th>
                    <th>Status</th>
                    <th>Applied</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(loan => (
                    <tr key={loan.id}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>{loan.loanId}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{loan.accountNumber}</td>
                      <td style={{ fontWeight: 500 }}>{loan.purpose}</td>
                      <td style={{ fontWeight: 600, color: 'var(--gold)' }}>{formatCurrency(loan.amountPaise)}</td>
                      <td>{loan.termMonths}mo</td>
                      <td><span className={`badge ${statusBadge(loan.status)}`}>{loan.status}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {loan.createdAt?.toDate ? loan.createdAt.toDate().toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {loan.status === 'pending' && (
                            <>
                              <button className="btn btn-success btn-sm" disabled={processing === loan.loanId} onClick={() => handleAction(loan.loanId, 'approved', loan.accountNumber)}>Approve</button>
                              <button className="btn btn-danger btn-sm" disabled={processing === loan.loanId} onClick={() => handleAction(loan.loanId, 'rejected', loan.accountNumber)}>Reject</button>
                            </>
                          )}
                          {loan.status === 'approved' && (
                            <button className="btn btn-primary btn-sm" disabled={processing === loan.loanId} onClick={() => handleAction(loan.loanId, 'disbursed', loan.accountNumber)}>Mark Disbursed</button>
                          )}
                          {loan.status === 'disbursed' && (
                            <button className="btn btn-secondary btn-sm" disabled={processing === loan.loanId} onClick={() => handleAction(loan.loanId, 'closed', loan.accountNumber)}>Close</button>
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
      </div>
    </Layout>
  );
}
