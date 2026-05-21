// src/pages/staff/StaffTransferPage.jsx
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { internalTransfer, getAccountByNumber } from '../../services/accountService.js';
import { rupeesToPaise, formatCurrency } from '../../utils/currency.js';
import { generateTransferId } from '../../utils/ids.js';
import styles from './StaffTransfer.module.css';

export default function StaffTransferPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({ fromAccount: '', toAccount: '', amount: '', note: '' });
  const [preview, setPreview] = useState(null);
  const [step, setStep] = useState('form');
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');

  const handleChange = e => { setForm(p => ({ ...p, [e.target.name]: e.target.value })); setError(''); };

  const resolve = async () => {
    if (!form.fromAccount || !form.toAccount || !form.amount) { setError('All fields are required'); return; }
    if (form.fromAccount === form.toAccount) { setError('From and To accounts must be different'); return; }
    const amountPaise = rupeesToPaise(form.amount);
    setResolving(true); setError('');
    try {
      const [from, to] = await Promise.all([getAccountByNumber(form.fromAccount), getAccountByNumber(form.toAccount)]);
      if (!from) throw new Error('Source account not found');
      if (!to) throw new Error('Destination account not found');
      if (from.status !== 'active') throw new Error('Source account is not active');
      if (to.status !== 'active') throw new Error('Destination account is not active');
      if (from.balancePaise < amountPaise) throw new Error(`Insufficient balance. Available: ${formatCurrency(from.balancePaise)}`);
      setPreview({ from, to, amountPaise });
      setStep('confirm');
    } catch (err) { setError(err.message); }
    finally { setResolving(false); }
  };

  const execute = async () => {
    if (!preview) return;
    setLoading(true); setError('');
    const transferId = generateTransferId();
    try {
      await internalTransfer({
        fromUid: preview.from.uid,
        fromAccountNumber: preview.from.accountNumber,
        toAccountNumber: preview.to.accountNumber,
        amountPaise: preview.amountPaise,
        note: form.note || 'Staff-initiated transfer',
        transferId,
      });
      setSuccess({ transferId, amountPaise: preview.amountPaise, from: preview.from.fullName, to: preview.to.fullName });
      setStep('done');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const reset = () => {
    setForm({ fromAccount: '', toAccount: '', amount: '', note: '' });
    setPreview(null); setSuccess(null); setError(''); setStep('form');
  };

  return (
    <Layout title="Internal Transfer">
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: '100%', maxWidth: 560 }}>
          <div className="card">
            <div className="section-header" style={{ marginBottom: 24 }}>
              <div><div className="section-title">Process Internal Transfer</div><div className="section-subtitle">Transfer funds between accounts at this branch</div></div>
            </div>

            {step === 'done' && success && (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ width: 64, height: 64, background: 'var(--success-bg)', border: '2px solid var(--success)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, color: 'var(--success)', margin: '0 auto 20px' }}>✓</div>
                <h3 style={{ fontFamily: 'var(--font-display)', marginBottom: 8 }}>Transfer Complete</h3>
                <p style={{ marginBottom: 24 }}>{success.from} → {success.to}: <strong className="text-success">{formatCurrency(success.amountPaise)}</strong></p>
                <div style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: 14, marginBottom: 24, fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                  Transfer ID: {success.transferId}
                </div>
                <button className="btn btn-primary" onClick={reset}>New Transfer</button>
              </div>
            )}

            {step === 'form' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {error && <div className="alert alert-danger">{error}</div>}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Source Account Number</label>
                  <input type="text" name="fromAccount" value={form.fromAccount} onChange={handleChange} placeholder="Sender's account number" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Destination Account Number</label>
                  <input type="text" name="toAccount" value={form.toAccount} onChange={handleChange} placeholder="Recipient's account number" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Amount (₹)</label>
                  <input type="number" name="amount" value={form.amount} onChange={handleChange} placeholder="0.00" min="1" step="0.01" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Reference Note</label>
                  <input type="text" name="note" value={form.note} onChange={handleChange} placeholder="e.g. Cash deposit, Cheque clearance" maxLength={100} />
                </div>
                <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={resolve} disabled={resolving}>
                  {resolving ? <><span className="spinner spinner-sm" /> Looking up accounts…</> : 'Verify & Continue →'}
                </button>
              </div>
            )}

            {step === 'confirm' && preview && (
              <div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
                  <div style={{ flex: 1, background: 'var(--bg-input)', borderRadius: 'var(--radius-md)', padding: 16, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>FROM</div>
                    <div style={{ fontWeight: 600 }}>{preview.from.fullName}</div>
                    <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{preview.from.accountNumber}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{formatCurrency(preview.from.balancePaise)}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', color: 'var(--gold)', fontSize: 20 }}>→</div>
                  <div style={{ flex: 1, background: 'var(--bg-input)', borderRadius: 'var(--radius-md)', padding: 16, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>TO</div>
                    <div style={{ fontWeight: 600 }}>{preview.to.fullName}</div>
                    <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{preview.to.accountNumber}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{formatCurrency(preview.to.balancePaise)}</div>
                  </div>
                </div>
                <div style={{ textAlign: 'center', padding: 20, background: 'var(--gold-muted)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', marginBottom: 20 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>TRANSFER AMOUNT</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 36, color: 'var(--gold)', fontWeight: 700 }}>{formatCurrency(preview.amountPaise)}</div>
                </div>
                {error && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setStep('form')} disabled={loading}>Back</button>
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={execute} disabled={loading}>
                    {loading ? <><span className="spinner spinner-sm" /> Processing…</> : 'Confirm Transfer'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
