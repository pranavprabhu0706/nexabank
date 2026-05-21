// src/pages/auth/RegisterPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { customerRegister } from '../../services/customerAuthService.js';
import { submitRegistrationRequest } from '../../services/accountService.js';
import { rupeesToPaise } from '../../utils/currency.js';
import { BANK_NAME } from '../../services/firebase.js';
import styles from './Auth.module.css';

const STEPS = ['Account', 'Personal', 'KYC', 'Review'];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
    phone: '',
    address: '',
    dateOfBirth: '',
    initialDeposit: '',
    kycDocType: 'aadhaar',
    kycDocNumber: '',
    kycDocUrl: '',
  });

  const handleChange = (e) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    setError('');
  };

  const validateStep = () => {
    if (step === 0) {
      if (!form.email || !form.password || !form.confirmPassword) return 'All fields are required';
      if (form.password.length < 6) return 'Password must be at least 6 characters';
      if (form.password !== form.confirmPassword) return 'Passwords do not match';
    }
    if (step === 1) {
      if (!form.fullName || !form.phone || !form.address || !form.dateOfBirth) return 'All fields are required';
      if (!form.initialDeposit || parseFloat(form.initialDeposit) < 500) return 'Minimum initial deposit is ₹500';
    }
    if (step === 2) {
      if (!form.kycDocNumber) return 'Document number is required';
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep();
    if (err) { setError(err); return; }
    setError('');
    setStep(s => s + 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      // Create Firebase Auth account
      const user = await customerRegister(form.email, form.password);

      // Submit registration request
      await submitRegistrationRequest({
        uid: user.uid,
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        dateOfBirth: form.dateOfBirth,
        initialDepositPaise: rupeesToPaise(form.initialDeposit),
        kycDocType: form.kycDocType,
        kycDocNumber: form.kycDocNumber,
        kycDocUrl: form.kycDocUrl || '',
      });

      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className={styles.authPage} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', maxWidth: 440, padding: '40px 24px' }}>
          <div style={{ fontSize: 64, marginBottom: 24 }}>✓</div>
          <h2 style={{ fontFamily: 'var(--font-display)', marginBottom: 12, color: 'var(--gold)' }}>
            Application Submitted!
          </h2>
          <p style={{ marginBottom: 32, lineHeight: 1.7 }}>
            Your account application is under review. A bank manager will review your KYC documents and approve your account.
            You will be notified by email once the decision is made.
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authPage}>
      <div className={styles.authLeft}>
        <div className={styles.authLeftBg} />
        <div className={styles.authLeftContent}>
          <div className={styles.authLogo}>
            <div className={styles.authLogoIcon}>N</div>
            <span className={styles.authLogoName}>{BANK_NAME}</span>
          </div>
          <div className={styles.authHero}>
            <h1 className={styles.authHeroTitle}>
              Open Your
              <span className={styles.authHeroGold}>Account Today</span>
            </h1>
            <p className={styles.authHeroDesc}>
              Join thousands of customers banking with NexaBank. Quick setup, secure transfers, and dedicated support.
            </p>
          </div>
        </div>
        <div className={styles.authLeftDecor} />
        <div className={styles.authLeftDecor2} />
      </div>

      <div className={styles.authRight}>
        <div className={styles.authBox}>
          <div className={styles.authBoxHeader}>
            <h2 className={styles.authBoxTitle}>Create Account</h2>
            <p className={styles.authBoxSubtitle}>Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
          </div>

          {/* Step indicator */}
          <div className={styles.stepIndicator}>
            {STEPS.map((s, i) => (
              <>
                <div key={s} className={`${styles.step} ${i === step ? styles.active : ''} ${i < step ? styles.done : ''}`}>
                  {i < step ? '✓' : i + 1}
                </div>
                {i < STEPS.length - 1 && (
                  <div key={`line-${i}`} className={`${styles.stepLine} ${i < step ? styles.done : ''}`} />
                )}
              </>
            ))}
          </div>

          {error && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{error}</div>}

          {/* Step 0: Credentials */}
          {step === 0 && (
            <div className={styles.authForm}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Email Address</label>
                <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="you@example.com" required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Password</label>
                <input type="password" name="password" value={form.password} onChange={handleChange} placeholder="Min 6 characters" required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Confirm Password</label>
                <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} placeholder="Repeat password" required />
              </div>
            </div>
          )}

          {/* Step 1: Personal */}
          {step === 1 && (
            <div className={styles.authForm}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Full Name</label>
                <input type="text" name="fullName" value={form.fullName} onChange={handleChange} placeholder="As per ID document" required />
              </div>
              <div className="grid-2">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Phone Number</label>
                  <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 98765 43210" required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Date of Birth</label>
                  <input type="date" name="dateOfBirth" value={form.dateOfBirth} onChange={handleChange} required />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Address</label>
                <textarea name="address" value={form.address} onChange={handleChange} placeholder="Full residential address" required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Initial Deposit (₹)</label>
                <input type="number" name="initialDeposit" value={form.initialDeposit} onChange={handleChange} placeholder="Minimum ₹500" min="500" step="0.01" required />
              </div>
            </div>
          )}

          {/* Step 2: KYC */}
          {step === 2 && (
            <div className={styles.authForm}>
              <div className="alert alert-info">
                Upload your identity document for KYC verification. Your manager will verify these details.
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Document Type</label>
                <select name="kycDocType" value={form.kycDocType} onChange={handleChange}>
                  <option value="aadhaar">Aadhaar Card</option>
                  <option value="pan">PAN Card</option>
                  <option value="passport">Passport</option>
                  <option value="dl">Driving License</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Document Number</label>
                <input type="text" name="kycDocNumber" value={form.kycDocNumber} onChange={handleChange} placeholder="Enter document number" required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Document URL / Reference (Optional)</label>
                <input type="text" name="kycDocUrl" value={form.kycDocUrl} onChange={handleChange} placeholder="https://storage.example.com/doc.jpg" />
              </div>
            </div>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <div>
              <div className="card card-gold" style={{ marginBottom: 16 }}>
                <div style={{ display: 'grid', gap: 12 }}>
                  {[
                    { label: 'Email', value: form.email },
                    { label: 'Full Name', value: form.fullName },
                    { label: 'Phone', value: form.phone },
                    { label: 'Date of Birth', value: form.dateOfBirth },
                    { label: 'Initial Deposit', value: `₹${form.initialDeposit}` },
                    { label: 'KYC Document', value: `${form.kycDocType.toUpperCase()} — ${form.kycDocNumber}` },
                  ].map(item => (
                    <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                      <span style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                      <span style={{ fontWeight: 500 }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                By submitting, you agree to NexaBank's terms and conditions. Your account will be activated after manager review.
              </p>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            {step > 0 && (
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setStep(s => s - 1)}>
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleNext}>
                Continue
              </button>
            ) : (
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSubmit} disabled={loading}>
                {loading ? <><span className="spinner spinner-sm" /> Submitting…</> : 'Submit Application'}
              </button>
            )}
          </div>

          <div className={styles.authFooter}>
            Already have an account?{' '}
            <a href="/" className={styles.authFooterLink}>Sign in</a>
          </div>
        </div>
      </div>
    </div>
  );
}
