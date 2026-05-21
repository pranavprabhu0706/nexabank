// src/components/layout/Layout.jsx
import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { staffLogout } from '../../services/staffService.js';
import { customerLogout } from '../../services/customerAuthService.js';
import { BANK_NAME, IFSC_CODE } from '../../services/firebase.js';
import styles from './Layout.module.css';

// ─── Navigation configs ────────────────────────────────────────────────────
const customerNav = [
  { section: 'Banking', links: [
    { to: '/dashboard', icon: '◈', label: 'Dashboard' },
    { to: '/transfer', icon: '⇄', label: 'Transfer Money' },
    { to: '/transactions', icon: '≡', label: 'Transactions' },
    { to: '/loans', icon: '⊞', label: 'Loans' },
  ]},
  { section: 'Account', links: [
    { to: '/profile', icon: '◉', label: 'Profile & KYC' },
  ]},
];

const staffNav = [
  { section: 'Overview', links: [
    { to: '/staff/dashboard', icon: '◈', label: 'Dashboard' },
  ]},
  { section: 'Customers', links: [
    { to: '/staff/accounts', icon: '◎', label: 'Accounts', roles: ['teller','manager','admin'] },
    { to: '/staff/requests', icon: '⊡', label: 'Account Requests', roles: ['manager','admin'] },
    { to: '/staff/loans', icon: '⊞', label: 'Loan Applications', roles: ['manager','admin'] },
  ]},
  { section: 'Transfers', links: [
    { to: '/staff/transfers', icon: '⇄', label: 'Internal Transfers', roles: ['teller','manager','admin'] },
  ]},
  { section: 'Administration', links: [
    { to: '/staff/manage-staff', icon: '◎', label: 'Manage Staff', roles: ['admin'] },
    { to: '/staff/audit', icon: '⊟', label: 'Audit Logs', roles: ['admin'] },
    { to: '/staff/settings', icon: '⚙', label: 'Bank Settings', roles: ['admin'] },
  ]},
];

export default function Layout({ children, title }) {
  const { user, staffData, accountData, userType, isAdmin, isManager } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    try {
      if (userType === 'staff') await staffLogout();
      else await customerLogout();
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const displayName = userType === 'staff'
    ? staffData?.fullName || 'Staff'
    : accountData?.fullName || user?.email?.split('@')[0] || 'Customer';

  const roleLabel = userType === 'staff'
    ? staffData?.role || 'Staff'
    : 'Customer';

  const navItems = userType === 'staff' ? staffNav : customerNav;

  const canShowLink = (link) => {
    if (!link.roles) return true;
    if (isAdmin) return true;
    if (isManager && link.roles.includes('manager')) return true;
    if (link.roles.includes('teller')) return true;
    return false;
  };

  return (
    <div className={styles.layout}>
      {/* Overlay for mobile */}
      <div
        className={`${styles.overlay} ${sidebarOpen ? styles.visible : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.open : ''}`}>
        <div className={styles.sidebarBrand}>
          <div className={styles.brandLogo}>
            <div className={styles.brandIcon}>N</div>
            <span className={styles.brandName}>{BANK_NAME}</span>
          </div>
          <div className={styles.brandTagline}>Secure · Trusted · Global</div>
        </div>

        <nav className={styles.sidebarNav}>
          {navItems.map((section) => {
            const visibleLinks = section.links.filter(canShowLink);
            if (!visibleLinks.length) return null;
            return (
              <div key={section.section} className={styles.navSection}>
                <div className={styles.navSectionLabel}>{section.section}</div>
                {visibleLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`${styles.navLink} ${location.pathname === link.to ? styles.active : ''}`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className={styles.navIcon}>{link.icon}</span>
                    {link.label}
                    {link.badge && <span className={styles.navBadge}>{link.badge}</span>}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userCard}>
            <div className={styles.userAvatar}>
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className={styles.userName}>{displayName}</div>
              <div className={styles.userRole}>{roleLabel}</div>
            </div>
          </div>
          <button
            className="btn btn-secondary"
            style={{ width: '100%', fontSize: '13px', padding: '8px' }}
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button className={styles.hamburger} onClick={() => setSidebarOpen(!sidebarOpen)}>
              ☰
            </button>
            <span className={styles.topbarTitle}>{title}</span>
          </div>
          <div className={styles.topbarRight}>
            <div className={styles.topbarBank}>
              ◈ {IFSC_CODE}
            </div>
          </div>
        </header>

        <main className={`${styles.content} page-enter`}>
          {children}
        </main>
      </div>
    </div>
  );
}
