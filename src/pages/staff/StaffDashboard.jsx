// src/pages/staff/StaffDashboard.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { getAllAccounts, getPendingRequests, getAllLoans, getAllRequests } from '../../services/accountService.js';
import { formatCurrency } from '../../utils/currency.js';
import { BANK_NAME, IFSC_CODE } from '../../services/firebase.js';
import styles from './StaffDashboard.module.css';

export default function StaffDashboard() {
  const { staffData, isAdmin, isManager } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ accounts: 0, pendingRequests: 0, totalBalance: 0, activeLoans: 0, frozenAccounts: 0 });
  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getAllAccounts(),
      getPendingRequests(),
      getAllLoans(),
    ]).then(([accounts, pending, loans]) => {
      const totalBalance = accounts.reduce((s, a) => s + (a.balancePaise || 0), 0);
      const frozenAccounts = accounts.filter(a => a.status === 'frozen').length;
      const activeLoans = loans.filter(l => l.status === 'approved' || l.status === 'disbursed').length;
      setStats({
        accounts: accounts.length,
        pendingRequests: pending.length,
        totalBalance,
        activeLoans,
        frozenAccounts,
      });
      setRecentRequests(pending.slice(0, 5));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <Layout title="Staff Dashboard">
      <div style={{ padding: 80, textAlign: 'center' }}><div className="spinner" /></div>
    </Layout>
  );

  const roleLabel = staffData?.role?.charAt(0).toUpperCase() + staffData?.role?.slice(1);

  return (
    <Layout title="Staff Dashboard">
      <div className={styles.dashboard}>
        {/* Welcome banner */}
        <div className={styles.welcomeBanner}>
          <div className={styles.welcomeBannerBg} />
          <div className={styles.welcomeContent}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
                {roleLabel} Portal
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, marginBottom: 4 }}>
                Welcome, {staffData?.fullName?.split(' ')[0] || 'Staff'}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                {BANK_NAME} · {IFSC_CODE}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {isManager && (
                <button className="btn btn-primary btn-sm" onClick={() => navigate('/staff/requests')}>
                  Review Requests {stats.pendingRequests > 0 && `(${stats.pendingRequests})`}
                </button>
              )}
              <button className="btn btn-secondary btn-sm" onClick={() => navigate('/staff/accounts')}>
                View Accounts
              </button>
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid-4">
          {[
            { label: 'Total Accounts', value: stats.accounts, icon: '◎', color: 'var(--info)' },
            { label: 'Pending Reviews', value: stats.pendingRequests, icon: '⊡', color: 'var(--warning)', urgent: stats.pendingRequests > 0 },
            { label: 'Active Loans', value: stats.activeLoans, icon: '⊞', color: 'var(--gold)' },
            { label: 'Frozen Accounts', value: stats.frozenAccounts, icon: '❄', color: 'var(--danger)' },
          ].map(s => (
            <div key={s.label} className={`stat-card ${s.urgent ? styles.urgentCard : ''}`} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div className="stat-label">{s.label}</div>
                <div style={{ fontSize: 20, color: s.color, opacity: 0.7 }}>{s.icon}</div>
              </div>
              <div className="stat-value" style={{ color: s.urgent ? 'var(--warning)' : undefined }}>{s.value}</div>
            </div>
          ))}
        </div>

        {isAdmin && (
          <div className="stat-card">
            <div className="stat-label">Total Funds Under Management</div>
            <div className="stat-value" style={{ fontSize: 32, color: 'var(--gold)' }}>{formatCurrency(stats.totalBalance)}</div>
            <div className="stat-sub">Across all active accounts</div>
          </div>
        )}

        {/* Quick actions */}
        <div className={styles.quickActions}>
          {[
            { icon: '◎', label: 'Manage Accounts', desc: 'View, freeze, and manage all accounts', action: () => navigate('/staff/accounts'), roles: ['teller'] },
            ...(isManager ? [
              { icon: '⊡', label: 'Account Requests', desc: `${stats.pendingRequests} pending review`, action: () => navigate('/staff/requests') },
              { icon: '⊞', label: 'Loan Applications', desc: 'Review and approve loans', action: () => navigate('/staff/loans') },
            ] : []),
            { icon: '⇄', label: 'Process Transfer', desc: 'Internal fund transfers', action: () => navigate('/staff/transfers'), roles: ['teller'] },
            ...(isAdmin ? [
              { icon: '◎', label: 'Manage Staff', desc: 'Add tellers and managers', action: () => navigate('/staff/manage-staff') },
              { icon: '⊟', label: 'Audit Logs', desc: 'Full audit trail', action: () => navigate('/staff/audit') },
              { icon: '⚙', label: 'Bank Settings', desc: 'Register bank on hub', action: () => navigate('/staff/settings') },
            ] : []),
          ].map(item => (
            <button key={item.label} className={styles.actionCard} onClick={item.action}>
              <div className={styles.actionIcon}>{item.icon}</div>
              <div className={styles.actionLabel}>{item.label}</div>
              <div className={styles.actionDesc}>{item.desc}</div>
            </button>
          ))}
        </div>

        {/* Pending requests preview */}
        {isManager && recentRequests.length > 0 && (
          <div className="card">
            <div className="section-header">
              <div>
                <div className="section-title">Pending Account Requests</div>
                <div className="section-subtitle">Requires your attention</div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => navigate('/staff/requests')}>View All</button>
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Email</th>
                    <th>Initial Deposit</th>
                    <th>KYC</th>
                    <th>Applied</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRequests.map(req => (
                    <tr key={req.id}>
                      <td style={{ fontWeight: 500 }}>{req.fullName}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{req.email}</td>
                      <td>{formatCurrency(req.initialDepositPaise)}</td>
                      <td><span className="badge badge-info">{req.kycDocType?.toUpperCase()}</span></td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {req.createdAt?.toDate ? req.createdAt.toDate().toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td>
                        <button className="btn btn-primary btn-sm" onClick={() => navigate('/staff/requests')}>Review</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
