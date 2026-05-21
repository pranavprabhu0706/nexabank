// src/pages/customer/TransactionsPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/layout/Layout.jsx';
import { getTransactions } from '../../services/accountService.js';
import { formatCurrency } from '../../utils/currency.js';
import styles from './Transactions.module.css';

export default function TransactionsPage() {
  const { accountData } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | credit | debit
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!accountData?.accountNumber) return;
    setLoading(true);
    getTransactions(accountData.accountNumber).then(txs => {
      setTransactions(txs);
      setLoading(false);
    });
  }, [accountData?.accountNumber]);

  const filtered = transactions
    .filter(t => filter === 'all' || t.type === filter)
    .filter(t => !search || t.description?.toLowerCase().includes(search.toLowerCase()) || t.transferId?.toLowerCase().includes(search.toLowerCase()));

  const totalCredits = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amountPaise, 0);
  const totalDebits = transactions.filter(t => t.type === 'debit').reduce((s, t) => s + t.amountPaise, 0);

  return (
    <Layout title="Transactions">
      <div className={styles.page}>
        <div className="grid-3" style={{ marginBottom: 24 }}>
          <div className="stat-card">
            <div className="stat-label">Total Transactions</div>
            <div className="stat-value">{transactions.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Credits</div>
            <div className="stat-value text-success" style={{ fontSize: 22 }}>{formatCurrency(totalCredits)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Debits</div>
            <div className="stat-value text-danger" style={{ fontSize: 22 }}>{formatCurrency(totalDebits)}</div>
          </div>
        </div>

        <div className="card">
          <div className={styles.toolbar}>
            <div className={styles.filterTabs}>
              {['all','credit','debit'].map(f => (
                <button
                  key={f}
                  className={`${styles.filterTab} ${filter === f ? styles.filterTabActive : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Search transactions…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ width: 240 }}
            />
          </div>

          {loading ? (
            <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">≡</div>
              <h3>No transactions found</h3>
              <p>Try adjusting your filters</p>
            </div>
          ) : (
            <div className="table-wrapper" style={{ marginTop: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Transfer ID</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'right' }}>Balance After</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(tx => (
                    <tr key={tx.id}>
                      <td>
                        <span className={`badge ${tx.type === 'credit' ? 'badge-success' : 'badge-danger'}`}>
                          {tx.type === 'credit' ? '↓ Credit' : '↑ Debit'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{tx.description}</div>
                        {tx.isInterbank && <div style={{ fontSize: 11, color: 'var(--gold)', marginTop: 2 }}>Interbank</div>}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>{tx.transferId}</td>
                      <td style={{ fontSize: 13, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {tx.createdAt?.toDate ? tx.createdAt.toDate().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        <span className={tx.type === 'credit' ? 'text-success' : 'text-danger'}>
                          {tx.type === 'credit' ? '+' : '−'}{formatCurrency(tx.amountPaise)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                        {tx.balanceAfterPaise !== undefined ? formatCurrency(tx.balanceAfterPaise) : '—'}
                      </td>
                      <td>
                        <span className={`badge ${tx.status === 'completed' ? 'badge-success' : tx.status === 'pending' ? 'badge-warning' : 'badge-danger'}`}>
                          {tx.status}
                        </span>
                      </td>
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
