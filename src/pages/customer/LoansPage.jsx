// src/pages/customer/LoansPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { submitLoanApplication, getLoans } from '../../services/accountService.js';
import { rupeesToPaise, formatCurrency } from '../../utils/currency.js';
import styles from './Loans.module.css';

const LOAN_PURPOSES = ['Home Loan', 'Personal Loan', 'Education Loan', 'Business Loan', 'Vehicle Loan', 'Medical Loan', 'Travel Loan', 'Other'];

export default function LoansPage() {
  const { user, accountData } = useAuth();
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({ amount: '', purpose: 'Personal Loan', termMonths: '12' });

  const loadLoans = () => {
    if (!user) return;
    setLoading(true);
    getLoans(user.uid).then(data => { setLoans(data); setLoading(false); });
  };

  useEffect(() => { loadLoans(); }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || parseFloat(form.amount) < 1000) { setError('Minimum loan amount is ₹1,000'); return; }
    setSubmitting(true); setError('');
    try {
      await submitLoanApplication({
        uid: user.uid,
        accountNumber: accountData.accountNumber,
        amountPaise: rupeesToPaise(form.amount),
        purpose: form.purpose,
        termMonths: parseInt(form.termMonths),
      });
      setSuccess('Loan application submitted successfully!');
      setShowForm(false);
      setForm({ amount: '', purpose: 'Personal Loan', termMonths: '12' });
      loadLoans();
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  const statusBadge = (status) => {
    const map = { pending: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger', disbursed: 'badge-gold', closed: 'badge-muted' };
    return map[status] || 'badge-muted';
  };

  if (!accountData || accountData.status !== 'active') {
    return (
      <Layout title="Loans">
        <div className="empty-state"><div className="empty-state-icon">⊞</div><h3>Account not active</h3><p>Your account must be active to apply for loans.</p></div>
      </Layout>
    );
  }

  return (
    <Layout title="Loans">
      <div className={styles.page}>
        <div className="section-header">
          <div><div className="section-title">My Loans</div><div className="section-subtitle">Manage your loan applications</div></div>
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Apply for Loan</button>
        </div>

        {success && <div className="alert alert-success">{success}</div>}

        {showForm && (
          <div className="modal-overlay" onClick={() => setShowForm(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h3>Apply for Loan</h3>
                  <p style={{ fontSize: 13, marginTop: 4 }}>Fill in your loan details below</p>
                </div>
                <button className="modal-close" onClick={() => setShowForm(false)}>✕</button>
              </div>
              {error && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Loan Purpose</label>
                  <select value={form.purpose} onChange={e => setForm(p => ({ ...p, purpose: e.target.value }))}>
                    {LOAN_PURPOSES.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="grid-2">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Loan Amount (₹)</label>
                    <input type="number" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} placeholder="Min ₹1,000" min="1000" step="0.01" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Term (Months)</label>
                    <select value={form.termMonths} onChange={e => setForm(p => ({ ...p, termMonths: e.target.value }))}>
                      {[6, 12, 24, 36, 48, 60, 84, 120, 180, 240].map(m => <option key={m} value={m}>{m} months</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: 14, fontSize: 13, color: 'var(--text-muted)' }}>
                  Your application will be reviewed by a bank manager. You will be notified of the decision.
                </div>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><span className="spinner spinner-sm" /> Submitting…</> : 'Submit Application'}
                </button>
              </form>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
        ) : loans.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <div className="empty-state-icon">⊞</div>
              <h3>No loan applications</h3>
              <p>Apply for a loan to get started</p>
            </div>
          </div>
        ) : (
          <div className={styles.loanGrid}>
            {loans.map(loan => (
              <div key={loan.id} className={`card ${styles.loanCard}`}>
                <div className={styles.loanHeader}>
                  <span className={styles.loanPurpose}>{loan.purpose}</span>
                  <span className={`badge ${statusBadge(loan.status)}`}>{loan.status}</span>
                </div>
                <div className={styles.loanAmount}>{formatCurrency(loan.amountPaise)}</div>
                <div className={styles.loanDetails}>
                  <div><span>Term</span><strong>{loan.termMonths} months</strong></div>
                  <div><span>Loan ID</span><strong style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{loan.loanId}</strong></div>
                  <div><span>Applied</span><strong>{loan.createdAt?.toDate ? loan.createdAt.toDate().toLocaleDateString('en-IN') : '—'}</strong></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
