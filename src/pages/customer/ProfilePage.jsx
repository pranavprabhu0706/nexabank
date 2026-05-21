// src/pages/customer/ProfilePage.jsx
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { BANK_NAME, IFSC_CODE } from '../../services/firebase.js';
import styles from './Profile.module.css';

export default function ProfilePage() {
  const { accountData, user } = useAuth();

  if (!accountData) {
    return <Layout title="Profile"><div className="empty-state"><div className="empty-state-icon">◉</div><h3>No account found</h3></div></Layout>;
  }

  const fields = [
    { label: 'Full Name', value: accountData.fullName },
    { label: 'Email', value: accountData.email },
    { label: 'Phone', value: accountData.phone },
    { label: 'Date of Birth', value: accountData.dateOfBirth },
    { label: 'Address', value: accountData.address },
  ];

  const bankFields = [
    { label: 'Account Number', value: accountData.accountNumber, mono: true },
    { label: 'IFSC Code', value: accountData.ifscCode, mono: true },
    { label: 'Bank', value: BANK_NAME },
    { label: 'Account Status', value: accountData.status },
    { label: 'Current Balance', value: formatCurrency(accountData.balancePaise) },
  ];

  const kycFields = [
    { label: 'KYC Status', value: accountData.kycVerified ? 'Verified ✓' : 'Pending', highlight: accountData.kycVerified },
    { label: 'Document Type', value: accountData.kycDocType?.toUpperCase() },
    { label: 'Document Number', value: accountData.kycDocNumber, mono: true },
  ];

  return (
    <Layout title="Profile & KYC">
      <div className={styles.page}>
        <div className={styles.profileHeader}>
          <div className={styles.avatar}>
            {accountData.fullName?.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className={styles.name}>{accountData.fullName}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{accountData.email}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <span className={`badge ${accountData.status === 'active' ? 'badge-success' : 'badge-danger'}`}>
                {accountData.status}
              </span>
              <span className={`badge ${accountData.kycVerified ? 'badge-success' : 'badge-warning'}`}>
                KYC {accountData.kycVerified ? 'Verified' : 'Pending'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid-2" style={{ gap: 20 }}>
          <div className="card">
            <h4 style={{ marginBottom: 20, color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>Personal Information</h4>
            <div className={styles.fieldList}>
              {fields.map(f => (
                <div key={f.label} className={styles.field}>
                  <span className={styles.fieldLabel}>{f.label}</span>
                  <span className={styles.fieldValue} style={f.mono ? { fontFamily: 'var(--font-mono)' } : {}}>{f.value || '—'}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <h4 style={{ marginBottom: 20, color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>Bank Account</h4>
              <div className={styles.fieldList}>
                {bankFields.map(f => (
                  <div key={f.label} className={styles.field}>
                    <span className={styles.fieldLabel}>{f.label}</span>
                    <span className={styles.fieldValue} style={f.mono ? { fontFamily: 'var(--font-mono)' } : {}}>{f.value || '—'}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <h4 style={{ marginBottom: 20, color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>KYC Details</h4>
              <div className={styles.fieldList}>
                {kycFields.map(f => (
                  <div key={f.label} className={styles.field}>
                    <span className={styles.fieldLabel}>{f.label}</span>
                    <span className={styles.fieldValue} style={{
                      ...(f.mono ? { fontFamily: 'var(--font-mono)' } : {}),
                      ...(f.highlight !== undefined ? { color: f.highlight ? 'var(--success)' : 'var(--warning)' } : {})
                    }}>{f.value || '—'}</span>
                  </div>
                ))}
                {accountData.kycDocUrl && (
                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>Document URL</span>
                    <a href={accountData.kycDocUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13 }}>View Document ↗</a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
