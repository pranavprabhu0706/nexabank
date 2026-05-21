// src/pages/customer/TransferPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import {
  internalTransfer,
  outboundInterbankTransfer,
  getAccountByNumber,
} from '../../services/accountService.js';
import {
  postTransferToHub,
  updateHubTransferStatus,
  fetchRegisteredBanks,
} from '../../services/hubService.js';
import { rupeesToPaise, formatCurrency } from '../../utils/currency.js';
import { generateTransferId } from '../../utils/ids.js';
import { BANK_ID, BANK_NAME, IFSC_CODE } from '../../services/firebase.js';
import styles from './Transfer.module.css';

export default function TransferPage() {
  const { user, accountData } = useAuth();

  const getBalancePaise = (acc) => {
    if (!acc) return 0;
    if (acc.balancePaise != null) return acc.balancePaise;
    if (acc.balance != null) return Math.round(acc.balance * 100);
    return 0;
  };

  const availableBalance = getBalancePaise(accountData);
  const [transferType, setTransferType] = useState('internal');
  const [banks, setBanks] = useState([]);
  const [form, setForm] = useState({
    toAccountNumber: '',
    toBankId: '',
    amount: '',
    note: '',
  });
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState('form');

  useEffect(() => {
    fetchRegisteredBanks().then(list => {
      const others = list.filter(b => b.bankId !== BANK_ID);
      setBanks(others);
      if (others.length > 0) setForm(p => ({ ...p, toBankId: others[0].bankId }));
    }).catch(console.error);
  }, []);

  const handleChange = (e) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    setError('');
  };

  const resolveRecipient = async () => {
    if (!form.toAccountNumber.trim()) {
      setError('Enter recipient account number');
      return;
    }
    if (!form.amount || parseFloat(form.amount) <= 0) {
      setError('Enter a valid amount');
      return;
    }
    const amountPaise = rupeesToPaise(form.amount);
    if (amountPaise > availableBalance) {
      setError('Insufficient balance');
      return;
    }
    if (transferType === 'interbank' && !form.toBankId) {
      setError('Select a destination bank');
      return;
    }

    setResolving(true);
    setError('');
    try {
      let recipientInfo = null;
      let targetBankId = BANK_ID;
      let targetBankName = BANK_NAME;
      let targetIfsc = IFSC_CODE;

      if (transferType === 'internal') {
        const acc = await getAccountByNumber(form.toAccountNumber);
        if (!acc) throw new Error('Account not found in this bank');
        if (acc.uid === user.uid) throw new Error('Cannot transfer to your own account');
        if (acc.status !== 'active') throw new Error('Recipient account is not active');
        recipientInfo = {
          name: acc.fullName || 'Account Holder',
          accountNumber: acc.accountNumber,
        };
      } else {
        // Interbank: user selects the destination bank from the dropdown.
        // No hub lookup needed — toAccountId on the hub IS the account number.
        const selectedBank = banks.find(b => b.bankId === form.toBankId);
        if (!selectedBank) throw new Error('Selected bank not found');
        targetBankId = selectedBank.bankId;
        targetBankName = selectedBank.bankName;
        targetIfsc = selectedBank.ifscCode;
        recipientInfo = {
          name: `Account at ${selectedBank.bankName}`,
          accountNumber: form.toAccountNumber,
        };
      }

      setPreview({ recipientInfo, amountPaise, targetBankId, targetBankName, targetIfsc });
      setStep('confirm');
    } catch (err) {
      setError(err.message);
    } finally {
      setResolving(false);
    }
  };

  const executeTransfer = async () => {
    if (!preview) return;
    setLoading(true);
    setError('');
    const transferId = generateTransferId();

    try {
      if (transferType === 'internal') {
        await internalTransfer({
          fromUid: user.uid,
          fromAccountNumber: accountData.accountNumber,
          toAccountNumber: form.toAccountNumber,
          amountPaise: preview.amountPaise,
          note: form.note,
          transferId,
        });
      } else {
        // Step 1: Debit locally
        await outboundInterbankTransfer({
          fromUid: user.uid,
          fromAccountNumber: accountData.accountNumber,
          toAccountNumber: form.toAccountNumber,
          toBankId: preview.targetBankId,
          toBankName: preview.targetBankName,
          amountPaise: preview.amountPaise,
          note: form.note,
          transferId,
        });

        // Step 2: Post to hub with correct field names
        await postTransferToHub({
          transferId,
          fromUid: user.uid,
          fromBankId: BANK_ID,
          fromBankName: BANK_NAME,
          fromIfsc: IFSC_CODE,
          toBankId: preview.targetBankId,
          toAccountNumber: form.toAccountNumber,
          amountPaise: preview.amountPaise,
          note: form.note,
        });

        // Step 3: Mark local debit as completed
        const { updateDoc, doc: firestoreDoc, serverTimestamp } = await import('firebase/firestore');
        const { privateDb } = await import('../../services/firebase.js');
        await updateDoc(firestoreDoc(privateDb, 'transactions', `${transferId}-debit`), {
          status: 'completed',
          updatedAt: serverTimestamp(),
        }).catch((e) => console.warn('Non-critical: debit status update failed', e));
      }

      setSuccess({ transferId, amountPaise: preview.amountPaise });
      setStep('done');
    } catch (err) {
      console.error('Transfer failed:', err);
      setError(`Transfer Failed: ${err.message || err}`);
      if (transferType !== 'internal') {
        updateHubTransferStatus(transferId, 'failed', { failureReason: err.message }).catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setForm({ toAccountNumber: '', toBankId: banks[0]?.bankId || '', amount: '', note: '' });
    setPreview(null);
    setSuccess(null);
    setError('');
    setStep('form');
  };

  if (!accountData || accountData.accountStatus === 'Pending') {
    return (
      <Layout title="Transfer Money">
        <div className="empty-state">
          <div className="empty-state-icon">⇄</div>
          <h3>Account Not Active</h3>
          <p>Your account must be active to complete transactions.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Transfer Money">
      <div className={styles.transferPage}>
        <div className={styles.transferCard}>

          {step === 'done' && success && (
            <div className={styles.successState}>
              <div className={styles.successIcon}>✓</div>
              <h2>Transfer Successful!</h2>
              <p>Your transfer has been processed.</p>
              <div className={styles.successDetails}>
                <div>
                  <span className="text-muted">Amount</span>
                  <strong className="text-success">{formatCurrency(success.amountPaise)}</strong>
                </div>
                <div>
                  <span className="text-muted">Transfer ID</span>
                  <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{success.transferId}</strong>
                </div>
              </div>
              <button className="btn btn-primary" onClick={reset}>New Transfer</button>
            </div>
          )}

          {step === 'form' && (
            <>
              <div className={styles.transferHeader}>
                <div className={styles.balancePill}>
                  Available: <strong>{formatCurrency(availableBalance)}</strong>
                </div>
              </div>

              <div className={styles.typeToggle}>
                <button
                  className={`${styles.typeBtn} ${transferType === 'internal' ? styles.typeBtnActive : ''}`}
                  onClick={() => { setTransferType('internal'); setError(''); }}
                >
                  <span>🏦</span> Within {BANK_NAME}
                </button>
                <button
                  className={`${styles.typeBtn} ${transferType === 'interbank' ? styles.typeBtnActive : ''}`}
                  onClick={() => { setTransferType('interbank'); setError(''); }}
                >
                  <span>⇄</span> Interbank Transfer
                </button>
              </div>

              {error && <div className="alert alert-danger">{error}</div>}

              <div className={styles.formSection}>
                <div className="form-group">
                  <label>Recipient Account Number</label>
                  <input
                    type="text"
                    name="toAccountNumber"
                    value={form.toAccountNumber}
                    onChange={handleChange}
                    placeholder="Enter account number"
                  />
                </div>

                {transferType === 'interbank' && (
                  <div className="form-group">
                    <label>Destination Bank</label>
                    {banks.length > 0 ? (
                      <select name="toBankId" value={form.toBankId} onChange={handleChange}>
                        {banks.map((b, i) => (
                          <option key={b.bankId || i} value={b.bankId}>
                            {b.bankName} — {b.ifscCode}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-muted" style={{ fontSize: 13 }}>
                        No other banks registered on the hub yet.
                      </p>
                    )}
                  </div>
                )}

                <div className="form-group">
                  <label>Amount (₹)</label>
                  <input
                    type="number"
                    name="amount"
                    value={form.amount}
                    onChange={handleChange}
                    placeholder="0.00"
                    min="1"
                    step="0.01"
                  />
                </div>

                <div className="form-group">
                  <label>Note (Optional)</label>
                  <input
                    type="text"
                    name="note"
                    value={form.note}
                    onChange={handleChange}
                    placeholder="e.g. Reference details"
                    maxLength={100}
                  />
                </div>

                <button
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%' }}
                  onClick={resolveRecipient}
                  disabled={resolving || (transferType === 'interbank' && banks.length === 0)}
                >
                  {resolving ? <><span className="spinner spinner-sm" /> Validating…</> : 'Continue →'}
                </button>
              </div>
            </>
          )}

          {step === 'confirm' && preview && (
            <div className={styles.confirmSection}>
              <h3 style={{ fontFamily: 'var(--font-display)', marginBottom: 24, textAlign: 'center' }}>
                Confirm Transfer
              </h3>

              <div className={styles.confirmAmount}>
                <div className={styles.confirmAmountLabel}>You are sending</div>
                <div className={styles.confirmAmountValue}>{formatCurrency(preview.amountPaise)}</div>
              </div>

              <div className={styles.confirmDetails}>
                {[
                  { label: 'To Account', value: form.toAccountNumber, mono: true },
                  { label: 'Recipient', value: preview.recipientInfo.name },
                  { label: 'Bank', value: preview.targetBankName },
                  { label: 'Type', value: transferType === 'internal' ? 'Intrabank' : 'Interbank (IMPS)' },
                  ...(form.note ? [{ label: 'Note', value: form.note }] : []),
                  { label: 'Balance After', value: formatCurrency(availableBalance - preview.amountPaise) },
                ].map((item, i) => (
                  <div key={i} className={styles.confirmRow}>
                    <span className={styles.confirmRowLabel}>{item.label}</span>
                    <span className={styles.confirmRowValue} style={item.mono ? { fontFamily: 'var(--font-mono)' } : {}}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>

              {error && <div className="alert alert-danger">{error}</div>}

              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setStep('form')} disabled={loading}>
                  Back
                </button>
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={executeTransfer} disabled={loading}>
                  {loading ? <><span className="spinner spinner-sm" /> Processing…</> : 'Confirm Transfer'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}