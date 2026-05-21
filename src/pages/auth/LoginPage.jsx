// src/pages/auth/LoginPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { customerLogin } from '../../services/customerAuthService.js';
import { staffLogin } from '../../services/staffService.js';
import { BANK_NAME } from '../../services/firebase.js';
import styles from './Auth.module.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('customer'); // 'customer' | 'staff'
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (tab === 'customer') {
        await customerLogin(form.email, form.password);
        navigate('/dashboard');
      } else {
        await staffLogin(form.email, form.password);
        navigate('/staff/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authPage}>
      {/* Left panel */}
      <div className={styles.authLeft}>
        <div className={styles.authLeftBg} />
        <div className={styles.authLeftContent}>
          <div className={styles.authLogo}>
            <div className={styles.authLogoIcon}>N</div>
            <span className={styles.authLogoName}>{BANK_NAME}</span>
          </div>
          <div className={styles.authHero}>
            <h1 className={styles.authHeroTitle}>
              Banking for the
              <span className={styles.authHeroGold}>Digital Age</span>
            </h1>
            <p className={styles.authHeroDesc}>
              Seamless interbank transfers, real-time balances, and enterprise-grade security — all in one unified platform.
            </p>
          </div>
          <div className={styles.authFeatures}>
            {[
              { icon: '⚡', text: 'Real-time interbank transfers' },
              { icon: '🔒', text: 'End-to-end encrypted transactions' },
              { icon: '◈', text: 'Atomic balance operations' },
              { icon: '📊', text: 'Complete audit trails' },
            ].map(f => (
              <div key={f.text} className={styles.authFeature}>
                <div className={styles.authFeatureIcon}>{f.icon}</div>
                <span>{f.text}</span>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.authLeftDecor} />
        <div className={styles.authLeftDecor2} />
      </div>

      {/* Right panel */}
      <div className={styles.authRight}>
        <div className={styles.authBox}>
          <div className={styles.authBoxHeader}>
            <h2 className={styles.authBoxTitle}>Welcome back</h2>
            <p className={styles.authBoxSubtitle}>Sign in to access your {BANK_NAME} account</p>
          </div>

          <div className={styles.authTabs}>
            <button
              className={`${styles.authTab} ${tab === 'customer' ? styles.active : ''}`}
              onClick={() => setTab('customer')}
            >
              Customer Portal
            </button>
            <button
              className={`${styles.authTab} ${tab === 'staff' ? styles.active : ''}`}
              onClick={() => setTab('staff')}
            >
              Staff Portal
            </button>
          </div>

          <form className={styles.authForm} onSubmit={handleSubmit}>
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="your@email.com"
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Password</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: '8px' }}
              disabled={loading}
            >
              {loading ? <><span className="spinner spinner-sm" /> Signing in…</> : 'Sign In'}
            </button>
          </form>

          {tab === 'customer' && (
            <div className={styles.authFooter}>
              Don't have an account?{' '}
              <a href="/register" className={styles.authFooterLink}>
                Open an account
              </a>
            </div>
          )}

          {tab === 'staff' && (
            <div className={styles.authFooter}>
              Staff accounts are created by the bank administrator.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
