// src/pages/staff/BankSettingsPage.jsx
import { useState, useEffect } from 'react';
import Layout from '../../components/layout/Layout.jsx';
import { registerBankOnHub, fetchRegisteredBanks } from '../../services/hubService.js';
import { BANK_ID, BANK_NAME, IFSC_CODE } from '../../services/firebase.js';
import {
  doc, setDoc, serverTimestamp, collection
} from 'firebase/firestore';
import { privateDb } from '../../services/firebase.js';
import { useAuth } from '../../context/AuthContext.jsx';
import styles from './BankSettings.module.css';

export default function BankSettingsPage() {
  const { user } = useAuth();
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState('');
  const [banks, setBanks] = useState([]);
  const [loadingBanks, setLoadingBanks] = useState(true);

  const loadBanks = () => {
    setLoadingBanks(true);
    fetchRegisteredBanks().then(data => { setBanks(data); setLoadingBanks(false); }).catch(() => setLoadingBanks(false));
  };

  useEffect(() => { loadBanks(); }, []);

  const handleRegister = async () => {
    setRegistering(true);
    try {
      await registerBankOnHub();
      // Also log to audit
      const auditRef = doc(collection(privateDb, 'audit_logs'));
      await setDoc(auditRef, {
        action: 'BANK_REGISTERED',
        actorId: user.uid,
        bankId: BANK_ID,
        bankName: BANK_NAME,
        ifscCode: IFSC_CODE,
        timestamp: serverTimestamp(),
      });
      setMessage(`${BANK_NAME} successfully registered/updated on the Shared Hub.`);
      loadBanks();
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setRegistering(false);
    }
  };

  const thisBank = banks.find(b => b.bankId === BANK_ID);

  return (
    <Layout title="Bank Settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {message && (
          <div className={`alert ${message.startsWith('Error') ? 'alert-danger' : 'alert-success'}`}>
            {message}
            <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        {/* Identity card */}
        <div className={styles.identityCard}>
          <div className={styles.identityBg} />
          <div className={styles.identityContent}>
            <div style={{ fontSize: 12, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Bank Identity</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700, marginBottom: 4 }}>{BANK_NAME}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, color: 'var(--text-muted)', marginBottom: 20 }}>{IFSC_CODE}</div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 'var(--radius-md)', padding: '10px 16px' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>BANK ID</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{BANK_ID}</div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 'var(--radius-md)', padding: '10px 16px' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>HUB STATUS</div>
                <div>
                  <span className={`badge ${thisBank ? 'badge-success' : 'badge-warning'}`}>
                    {thisBank ? '✓ Registered' : '✗ Not Registered'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Registration action */}
        <div className="card">
          <h4 style={{ fontFamily: 'var(--font-display)', marginBottom: 12, color: 'var(--gold)' }}>Hub Registration</h4>
          <p style={{ marginBottom: 20, lineHeight: 1.7 }}>
            Registering on the Shared Hub makes this bank discoverable for interbank transfers.
            Other banks can route payments to accounts at {BANK_NAME}.
            This must be done once after deployment and again whenever bank details change.
          </p>
          <div style={{ background: 'var(--warning-bg)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 'var(--radius-md)', padding: 14, marginBottom: 20, fontSize: 13, color: 'var(--warning)' }}>
            ⚠ This operation writes to the Shared Hub database. Ensure Hub credentials are configured in your .env file.
          </div>
          <button className="btn btn-primary" onClick={handleRegister} disabled={registering}>
            {registering ? <><span className="spinner spinner-sm" /> Registering…</> : `${thisBank ? 'Update' : 'Register'} ${BANK_NAME} on Hub`}
          </button>
        </div>

        {/* Network banks */}
        <div className="card">
          <div className="section-header">
            <div><div className="section-title">Interbank Network</div><div className="section-subtitle">Banks registered on the Shared Hub</div></div>
            <button className="btn btn-secondary btn-sm" onClick={loadBanks}>Refresh</button>
          </div>
          {loadingBanks ? (
            <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
          ) : banks.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">◈</div><h3>No banks registered</h3></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr><th>Bank</th><th>Bank ID</th><th>IFSC Code</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {banks.map(b => (
                    <tr key={b.id} style={{ background: b.bankId === BANK_ID ? 'var(--gold-muted)' : undefined }}>
                      <td style={{ fontWeight: 500 }}>
                        {b.bankName}
                        {b.bankId === BANK_ID && <span className="badge badge-gold" style={{ marginLeft: 8 }}>This Bank</span>}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{b.bankId}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{b.ifscCode}</td>
                      <td><span className={`badge ${b.status === 'active' ? 'badge-success' : 'badge-muted'}`}>{b.status}</span></td>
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
