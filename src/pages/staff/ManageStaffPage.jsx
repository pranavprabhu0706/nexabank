// src/pages/staff/ManageStaffPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { createStaff, getAllStaff } from '../../services/staffService.js';
import styles from './ManageStaff.module.css';

export default function ManageStaffPage() {
  const { user } = useAuth();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ email: '', password: '', fullName: '', role: 'teller' });
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    getAllStaff().then(data => { setStaff(data); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password || !form.fullName) { setError('All fields required'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setSubmitting(true); setError('');
    try {
      await createStaff({ ...form, createdBy: user.uid });
      setMessage(`Staff member ${form.fullName} created successfully!`);
      setShowForm(false);
      setForm({ email: '', password: '', fullName: '', role: 'teller' });
      load();
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  };

  const roleColor = r => ({ admin: 'badge-danger', manager: 'badge-gold', teller: 'badge-info' }[r] || 'badge-muted');

  return (
    <Layout title="Manage Staff">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {message && (
          <div className="alert alert-success">{message}
            <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        <div className="card">
          <div className="section-header">
            <div><div className="section-title">Staff Members</div><div className="section-subtitle">{staff.length} staff accounts</div></div>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Staff</button>
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
          ) : staff.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">◎</div><h3>No staff members</h3></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th></tr>
                </thead>
                <tbody>
                  {staff.map(s => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 32, height: 32, background: 'linear-gradient(135deg, var(--bg-surface), var(--bg-card))', border: '1px solid var(--border)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, color: 'var(--gold)', flexShrink: 0 }}>
                            {s.fullName?.charAt(0)}
                          </div>
                          <span style={{ fontWeight: 500 }}>{s.fullName}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{s.email}</td>
                      <td><span className={`badge ${roleColor(s.role)}`}>{s.role}</span></td>
                      <td><span className={`badge ${s.status === 'active' ? 'badge-success' : 'badge-muted'}`}>{s.status || 'active'}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {s.createdAt?.toDate ? s.createdAt.toDate().toLocaleDateString('en-IN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showForm && (
          <div className="modal-overlay" onClick={() => setShowForm(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div><h3>Add Staff Member</h3><p style={{ fontSize: 13, marginTop: 4 }}>Create a new teller or manager account</p></div>
                <button className="modal-close" onClick={() => setShowForm(false)}>✕</button>
              </div>
              {error && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Full Name</label>
                  <input type="text" value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} placeholder="Staff member's full name" required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Email Address</label>
                  <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="staff@nexabank.com" required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Temporary Password</label>
                  <input type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="Min 6 characters" required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Role</label>
                  <select value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                    <option value="teller">Teller — Can view accounts and process transfers</option>
                    <option value="manager">Manager — Can approve, hold, or reject accounts</option>
                  </select>
                </div>
                <div style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                  ⓘ The staff member should change their password after first login.
                </div>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><span className="spinner spinner-sm" /> Creating…</> : 'Create Staff Account'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
