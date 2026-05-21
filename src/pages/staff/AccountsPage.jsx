// src/pages/staff/AccountsPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { getAllAccounts, setAccountStatus, getTransactions } from '../../services/accountService.js';
import { registerAccountOnHub } from '../../services/hubService.js';
import { formatCurrency } from '../../utils/currency.js';
import styles from './Accounts.module.css';

export default function AccountsPage() {
  const { user, isManager } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedAcc, setSelectedAcc] = useState(null);
  const [accTxs, setAccTxs] = useState([]);
  const [txLoading, setTxLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  const loadAccounts = () => {
    setLoading(true);
    getAllAccounts().then(data => { setAccounts(data); setLoading(false); });
  };

  useEffect(() => { loadAccounts(); }, []);

  const filtered = accounts
    .filter(a => filter === 'all' || a.status === filter)
    .filter(a => !search || a.fullName?.toLowerCase().includes(search.toLowerCase()) || a.accountNumber?.includes(search) || a.email?.toLowerCase().includes(search.toLowerCase()));

  const viewAccount = async (acc) => {
    setSelectedAcc(acc);
    setTxLoading(true);
    const txs = await getTransactions(acc.accountNumber);
    setAccTxs(txs.slice(0, 20));
    setTxLoading(false);
  };

  const toggleFreeze = async (acc) => {
    const newStatus = acc.status === 'frozen' ? 'active' : 'frozen';
    if (!window.confirm(`${newStatus === 'frozen' ? 'Freeze' : 'Unfreeze'} account for ${acc.fullName}?`)) return;
    setProcessing(true);
    try {
      await setAccountStatus(acc.uid, newStatus, user.uid);
      setMessage(`Account ${newStatus === 'frozen' ? 'frozen' : 'unfrozen'} successfully`);
      loadAccounts();
      if (selectedAcc?.uid === acc.uid) setSelectedAcc(prev => ({ ...prev, status: newStatus }));
    } catch (err) { setMessage(`Error: ${err.message}`); }
    finally { setProcessing(false); }
  };

  const syncAllToHub = async () => {
    if (!window.confirm('Sync all active accounts to the interbank hub? This makes them discoverable for interbank transfers.')) return;
    setSyncing(true);
    setSyncResult(null);
    let succeeded = 0, failed = 0;
    try {
      const allAccounts = await getAllAccounts();
      const active = allAccounts.filter(a => a.status === 'active');
      for (const acc of active) {
        try {
          await registerAccountOnHub(acc.uid, acc.accountNumber);
          succeeded++;
        } catch (err) {
          console.error(`Failed to sync ${acc.accountNumber}:`, err.message);
          failed++;
        }
      }
      setSyncResult({ succeeded, failed, total: active.length });
      setMessage(`Hub sync complete: ${succeeded} accounts registered${failed > 0 ? `, ${failed} failed` : ''}.`);
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const syncSingleToHub = async (acc) => {
    setProcessing(true);
    try {
      await registerAccountOnHub(acc.uid, acc.accountNumber);
      setMessage(`Account ${acc.accountNumber} synced to hub successfully.`);
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const statusBadge = (s) => ({ active: 'badge-success', frozen: 'badge-danger', closed: 'badge-muted' }[s] || 'badge-muted');

  return (
    <Layout title="Accounts">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {message && (
          <div className={`alert ${message.startsWith('Error') ? 'alert-danger' : 'alert-success'}`}>
            {message}
            <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        <div className="card">
          <div className="section-header">
            <div><div className="section-title">All Accounts</div><div className="section-subtitle">{filtered.length} accounts</div></div>
            <button
              className="btn btn-secondary"
              onClick={syncAllToHub}
              disabled={syncing}
              title="Register all active accounts on the interbank hub so other banks can send them money"
            >
              {syncing ? <><span className="spinner spinner-sm" /> Syncing…</> : '⇄ Sync All to Hub'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
            <input type="text" placeholder="Search by name, email, account number…" value={search} onChange={e => setSearch(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
            <div style={{ display: 'flex', gap: 4, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: 3 }}>
              {['all','active','frozen'].map(f => (
                <button key={f} onClick={() => setFilter(f)} style={{
                  padding: '6px 14px', borderRadius: 7, border: 'none', fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  background: filter === f ? 'var(--bg-card)' : 'none',
                  color: filter === f ? 'var(--gold)' : 'var(--text-muted)',
                }}>{f}</button>
              ))}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">◎</div><h3>No accounts found</h3></div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Account Holder</th>
                    <th>Account Number</th>
                    <th>Balance</th>
                    <th>KYC</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(acc => (
                    <tr key={acc.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{acc.fullName}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{acc.email}</div>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{acc.accountNumber}</td>
                      <td style={{ fontWeight: 600 }}>{formatCurrency(acc.balancePaise)}</td>
                      <td><span className={`badge ${acc.kycVerified ? 'badge-success' : 'badge-warning'}`}>{acc.kycVerified ? 'Verified' : 'Pending'}</span></td>
                      <td><span className={`badge ${statusBadge(acc.status)}`}>{acc.status}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {acc.createdAt?.toDate ? acc.createdAt.toDate().toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => viewAccount(acc)}>View</button>
                          {acc.status === 'active' && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => syncSingleToHub(acc)}
                              disabled={processing}
                              title="Register this account on the interbank hub"
                            >⇄ Sync</button>
                          )}
                          {isManager && (
                            <button
                              className={`btn btn-sm ${acc.status === 'frozen' ? 'btn-success' : 'btn-danger'}`}
                              onClick={() => toggleFreeze(acc)}
                              disabled={processing}
                            >
                              {acc.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Account detail modal */}
        {selectedAcc && (
          <div className="modal-overlay" onClick={() => setSelectedAcc(null)}>
            <div className="modal" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h3>{selectedAcc.fullName}</h3>
                  <p style={{ fontSize: 13, marginTop: 4, fontFamily: 'var(--font-mono)' }}>{selectedAcc.accountNumber}</p>
                </div>
                <button className="modal-close" onClick={() => setSelectedAcc(null)}>✕</button>
              </div>

              <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
                <div style={{ flex: 1, background: 'var(--bg-input)', borderRadius: 'var(--radius-md)', padding: 16 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>BALANCE</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--gold)' }}>{formatCurrency(selectedAcc.balancePaise)}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
                  <span className={`badge ${statusBadge(selectedAcc.status)}`}>{selectedAcc.status}</span>
                  <span className={`badge ${selectedAcc.kycVerified ? 'badge-success' : 'badge-warning'}`}>KYC {selectedAcc.kycVerified ? 'OK' : 'Pending'}</span>
                </div>
              </div>

              <div className={styles.detailGrid} style={{ marginBottom: 20 }}>
                {[
                  { label: 'Email', value: selectedAcc.email },
                  { label: 'Phone', value: selectedAcc.phone },
                  { label: 'IFSC', value: selectedAcc.ifscCode, mono: true },
                  { label: 'KYC Doc', value: `${selectedAcc.kycDocType?.toUpperCase()} · ${selectedAcc.kycDocNumber}` },
                ].map(f => (
                  <div key={f.label} className={styles.detailRow}>
                    <span>{f.label}</span>
                    <strong style={f.mono ? { fontFamily: 'var(--font-mono)' } : {}}>{f.value}</strong>
                  </div>
                ))}
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>Recent Transactions</div>
                {txLoading ? <div style={{ textAlign: 'center', padding: 20 }}><div className="spinner spinner-sm" style={{ margin: 'auto' }} /></div> : (
                  accTxs.length === 0 ? <p style={{ fontSize: 13, textAlign: 'center' }}>No transactions yet</p> : (
                    <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                      {accTxs.map(tx => (
                        <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: 13 }}>
                          <div>
                            <div style={{ fontWeight: 500 }}>{tx.description}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{tx.transferId}</div>
                          </div>
                          <span style={{ fontWeight: 600, color: tx.type === 'credit' ? 'var(--success)' : 'var(--danger)' }}>
                            {tx.type === 'credit' ? '+' : '−'}{formatCurrency(tx.amountPaise)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>

              {isManager && (
                <button
                  className={`btn ${selectedAcc.status === 'frozen' ? 'btn-success' : 'btn-danger'}`}
                  style={{ width: '100%' }}
                  onClick={() => { toggleFreeze(selectedAcc); }}
                  disabled={processing}
                >
                  {selectedAcc.status === 'frozen' ? 'Unfreeze Account' : 'Freeze Account'}
                </button>
              )}
              {selectedAcc.status === 'active' && (
                <button
                  className="btn btn-secondary"
                  style={{ width: '100%', marginTop: 8 }}
                  onClick={() => syncSingleToHub(selectedAcc)}
                  disabled={processing}
                >
                  ⇄ Sync to Interbank Hub
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}