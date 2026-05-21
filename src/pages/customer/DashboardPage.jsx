// src/pages/customer/DashboardPage.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { listenToAccount, getTransactions } from '../../services/accountService.js';
import { formatCurrency, formatCurrencyCompact } from '../../utils/currency.js';
import { BANK_NAME, IFSC_CODE } from '../../services/firebase.js';
import styles from './Dashboard.module.css';

export default function CustomerDashboard() {
  const { user, accountData, registrationData, refreshAccountData } = useAuth();
  const navigate = useNavigate();
  const [account, setAccount] = useState(accountData);
  const [transactions, setTransactions] = useState([]);
  const [loadingTx, setLoadingTx] = useState(false);

  // Real-time account listener
  useEffect(() => {
    if (!user || !accountData) return;
    const unsub = listenToAccount(user.uid, (acc) => {
      setAccount(acc);
    });
    return unsub;
  }, [user, accountData]);

  // Load recent transactions
  useEffect(() => {
    if (!accountData?.accountNumber) return;
    setLoadingTx(true);
    getTransactions(accountData.accountNumber).then(txs => {
      setTransactions(txs.slice(0, 10));
      setLoadingTx(false);
    });
  }, [accountData?.accountNumber]);

  // Account pending state
  if (!accountData && registrationData) {
    const statusColors = {
      pending: 'warning',
      on_hold: 'warning',
      rejected: 'danger',
    };
    const status = registrationData.status;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: 480, width: '100%', textAlign: 'center' }}>
          <div style={{ fontSize: 64, marginBottom: 24 }}>
            {status === 'rejected' ? '✗' : '⏳'}
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', marginBottom: 12 }}>
            {status === 'pending' ? 'Application Under Review' :
             status === 'on_hold' ? 'Additional Information Required' :
             'Application Rejected'}
          </h2>
          <p style={{ marginBottom: 24 }}>
            {status === 'pending' && 'A bank manager is reviewing your application. You will be notified by email.'}
            {status === 'on_hold' && (registrationData.holdReason || 'Please contact your branch for additional information.')}
            {status === 'rejected' && (registrationData.rejectionReason || 'Your application did not meet our requirements.')}
          </p>
          <div className={`badge badge-${statusColors[status] || 'muted'}`} style={{ fontSize: 13, padding: '6px 16px' }}>
            Status: {status.replace('_', ' ').toUpperCase()}
          </div>
        </div>
      </div>
    );
  }

  if (!accountData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🏦</div>
          <h3 style={{ marginBottom: 8 }}>No Account Found</h3>
          <p style={{ marginBottom: 24 }}>You don't have an active account yet.</p>
          <button className="btn btn-primary" onClick={() => navigate('/register')}>Open Account</button>
        </div>
      </div>
    );
  }

  const totalCredits = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amountPaise, 0);
  const totalDebits = transactions.filter(t => t.type === 'debit').reduce((s, t) => s + t.amountPaise, 0);

  return (
    <Layout title="Dashboard">
      <div className={styles.dashboard}>
        {/* Balance Hero Card */}
        <div className={styles.balanceCard}>
          <div className={styles.balanceCardBg} />
          <div className={styles.balanceCardContent}>
            <div className={styles.balanceTop}>
              <div>
                <div className={styles.balanceLabel}>Available Balance</div>
                <div className={styles.balanceAmount}>{formatCurrency(account?.balancePaise || 0)}</div>
              </div>
              <div className={styles.balanceActions}>
                <button className="btn btn-primary btn-sm" onClick={() => navigate('/transfer')}>
                  ⇄ Transfer
                </button>
              </div>
            </div>
            <div className={styles.balanceDetails}>
              <div>
                <div className={styles.balanceDetailLabel}>Account Number</div>
                <div className={styles.balanceDetailValue} style={{ fontFamily: 'var(--font-mono)' }}>
                  {account?.accountNumber}
                </div>
              </div>
              <div>
                <div className={styles.balanceDetailLabel}>IFSC Code</div>
                <div className={styles.balanceDetailValue} style={{ fontFamily: 'var(--font-mono)' }}>
                  {account?.ifscCode}
                </div>
              </div>
              <div>
                <div className={styles.balanceDetailLabel}>Account Status</div>
                <div>
                  <span className={`badge badge-${account?.status === 'active' ? 'success' : 'danger'}`}>
                    {account?.status}
                  </span>
                </div>
              </div>
              <div>
                <div className={styles.balanceDetailLabel}>KYC Status</div>
                <div>
                  <span className={`badge badge-${account?.kycVerified ? 'success' : 'warning'}`}>
                    {account?.kycVerified ? 'Verified' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid-3" style={{ marginBottom: 24 }}>
          <div className="stat-card">
            <div className="stat-label">This Period Credits</div>
            <div className="stat-value text-success" style={{ fontSize: 22 }}>{formatCurrencyCompact(totalCredits)}</div>
            <div className="stat-sub">↑ Incoming</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">This Period Debits</div>
            <div className="stat-value text-danger" style={{ fontSize: 22 }}>{formatCurrencyCompact(totalDebits)}</div>
            <div className="stat-sub">↓ Outgoing</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Transactions</div>
            <div className="stat-value" style={{ fontSize: 22 }}>{transactions.length}</div>
            <div className="stat-sub">Recent activity</div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className={styles.quickActions}>
          {[
            { icon: '⇄', label: 'Transfer Money', desc: 'Send to any account', action: () => navigate('/transfer') },
            { icon: '≡', label: 'Transactions', desc: 'View full history', action: () => navigate('/transactions') },
            { icon: '⊞', label: 'Apply for Loan', desc: 'Get financing fast', action: () => navigate('/loans') },
            { icon: '◉', label: 'My Profile', desc: 'View KYC & details', action: () => navigate('/profile') },
          ].map(item => (
            <button key={item.label} className={styles.quickAction} onClick={item.action}>
              <div className={styles.quickActionIcon}>{item.icon}</div>
              <div className={styles.quickActionLabel}>{item.label}</div>
              <div className={styles.quickActionDesc}>{item.desc}</div>
            </button>
          ))}
        </div>

        {/* Recent Transactions */}
        <div className="card">
          <div className="section-header">
            <div>
              <div className="section-title">Recent Transactions</div>
              <div className="section-subtitle">Last {transactions.length} transactions</div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/transactions')}>
              View All
            </button>
          </div>
          {loadingTx ? (
            <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
          ) : transactions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">≡</div>
              <h3>No transactions yet</h3>
              <p>Your transaction history will appear here</p>
            </div>
          ) : (
            <div className={styles.txList}>
              {transactions.map(tx => (
                <div key={tx.id} className={styles.txItem}>
                  <div className={`${styles.txIcon} ${tx.type === 'credit' ? styles.txCredit : styles.txDebit}`}>
                    {tx.type === 'credit' ? '↓' : '↑'}
                  </div>
                  <div className={styles.txInfo}>
                    <div className={styles.txDesc}>{tx.description}</div>
                    <div className={styles.txMeta}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{tx.transferId}</span>
                      <span>·</span>
                      <span>{tx.createdAt?.toDate ? tx.createdAt.toDate().toLocaleDateString('en-IN') : '—'}</span>
                    </div>
                  </div>
                  <div className={styles.txAmount}>
                    <span className={tx.type === 'credit' ? 'text-success' : 'text-danger'}>
                      {tx.type === 'credit' ? '+' : '−'}{formatCurrency(tx.amountPaise)}
                    </span>
                    <div className={styles.txBalance}>{formatCurrency(tx.balanceAfterPaise)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
