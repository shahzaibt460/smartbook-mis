import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, downloadCsv } from '../api';
import { formatDate, formatPKR, whatsappLink, type AdminActivityRow, type ChatConversation, type Exchange, type Order } from '../types';
import ChatThread from '../components/ChatThread';
import { Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

interface Stats {
  totalUsers: number; activeUsers: number; totalSellers: number; totalBuyers: number;
  activeReaders: number; catalogBooks: number; totalOrders: number;
  grossSales: number; platformRevenue: number; totalExchanges: number; totalChats?: number; totalMessages?: number;
}
interface CategorySale { category: string; units: number; revenue: number }

const STATUS_BADGE: Record<string, string> = {
  Pending: 'badge-amber', Confirmed: 'badge-blue', Shipped: 'badge-purple', 'Out for Delivery': 'badge-blue',
  Delivered: 'badge-green', Cancelled: 'badge-red',
  Accepted: 'badge-green', Rejected: 'badge-red', Completed: 'badge-blue',
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${Math.max(0, sec)}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState<'monitor' | 'orders' | 'exchanges' | 'chatdesk' | 'reports'>('monitor');
  const [stats, setStats] = useState<Stats | null>(null);
  const [categorySales, setCategorySales] = useState<CategorySale[]>([]);
  const [activity, setActivity] = useState<AdminActivityRow[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState<Date>(new Date());
  const [exporting, setExporting] = useState('');
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConv, setActiveConv] = useState<ChatConversation | null>(null);
  const [chatFilter, setChatFilter] = useState<'all' | 'admin' | 'seller'>('all');
  const timer = useRef<number | null>(null);

  const loadStats = useCallback(async () => {
    const d = await api<{ stats: Stats; categorySales: CategorySale[] }>('/api/admin/stats');
    setStats(d.stats); setCategorySales(d.categorySales);
  }, []);

  const loadMonitor = useCallback(async () => {
    const d = await api<{ activity: AdminActivityRow[] }>('/api/admin/activity');
    setActivity(d.activity);
    setLastSync(new Date());
  }, []);

  const loadAll = useCallback(async () => {
    try {
      await Promise.all([loadStats(), loadMonitor()]);
      const [o, ex] = await Promise.all([
        api<{ orders: Order[] }>('/api/orders'),
        api<{ exchanges: Exchange[] }>('/api/exchanges'),
      ]);
      setOrders(o.orders); setExchanges(ex.exchanges);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not load admin data.');
    } finally { setLoading(false); }
  }, [loadStats, loadMonitor, push]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const loadConversations = useCallback(async () => {
    try {
      const d = await api<{ conversations: ChatConversation[] }>('/api/chat/conversations');
      setConversations(d.conversations);
      setActiveConv((cur) => (cur ? d.conversations.find((c) => c.id === cur.id) || cur : d.conversations[0] || null));
    } catch { /* best-effort */ }
  }, []);

  useEffect(() => {
    loadConversations();
    if (tab !== 'chatdesk') return;
    const timer = window.setInterval(loadConversations, 2500);
    return () => window.clearInterval(timer);
  }, [tab, loadConversations]);

  // 5-second auto-poll of the live monitor while it is the active tab.
  useEffect(() => {
    if (tab !== 'monitor') return;
    timer.current = window.setInterval(() => {
      loadMonitor().catch(() => undefined);
    }, 5000);
    return () => { if (timer.current) window.clearInterval(timer.current); };
  }, [tab, loadMonitor]);

  const toggleStatus = async (row: AdminActivityRow) => {
    const next = row.status === 'active' ? 'suspended' : 'active';
    try {
      await api(`/api/admin/users/${row.userId}/status`, { method: 'PUT', body: { status: next } });
      push('success', `${row.name} is now ${next}.`);
      await Promise.all([loadMonitor(), loadStats()]);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not update that account.');
    }
  };

  const setOrderStatus = async (id: number, status: string) => {
    try {
      await api(`/api/orders/${id}/status`, { method: 'PUT', body: { status } });
      push('success', `Order updated to ${status}.`);
      await loadAll();
    } catch (e) { push('error', e instanceof Error ? e.message : 'Update failed.'); }
  };

  const setExchangeStatus = async (id: number, status: Exchange['status']) => {
    try {
      await api(`/api/exchanges/${id}/status`, { method: 'PUT', body: { status } });
      push('success', `Exchange ${status.toLowerCase()}.`);
      await loadAll();
    } catch (e) { push('error', e instanceof Error ? e.message : 'Update failed.'); }
  };

  const doExport = async (type: string) => {
    setExporting(type);
    try {
      await downloadCsv(type);
      push('success', `Exported smartbook-${type}.csv`);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Export failed.');
    } finally { setExporting(''); }
  };

  if (!user) return null;
  if (loading || !stats) return <div className="container"><Spinner label="Loading the MIS dashboard…" /></div>;

  const maxRevenue = Math.max(1, ...categorySales.map((c) => c.revenue));

  return (
    <div className="container page">
      <p className="small muted" style={{ margin: 0 }}>Admin Master MIS Dashboard</p>
      <h1 className="section-title">Platform Command Center</h1>
      <p className="section-sub">
        Signed in as <b>{user.name}</b> ({user.email}). Every KPI below is calculated live from SQLite — and the monitor updates itself every 5 seconds.
      </p>

      <div className="kpi-grid mt-6">
        <div className="kpi-card"><div className="kpi-label">Total Users</div><div className="kpi-value">{stats.totalUsers}</div><div className="kpi-sub">{stats.activeUsers} active accounts</div></div>
        <div className="kpi-card"><div className="kpi-label">Active Readers (24h)</div><div className="kpi-value">{stats.activeReaders}</div><div className="kpi-sub">Activity in the last day</div></div>
        <div className="kpi-card"><div className="kpi-label">Catalog Books</div><div className="kpi-value">{stats.catalogBooks}</div><div className="kpi-sub">{stats.totalSellers} seller(s) publishing</div></div>
        <div className="kpi-card"><div className="kpi-label">Total Orders</div><div className="kpi-value">{stats.totalOrders}</div><div className="kpi-sub">{stats.totalBuyers} buyer account(s)</div></div>
        <div className="kpi-card"><div className="kpi-label">Gross Sales</div><div className="kpi-value">{formatPKR(stats.grossSales)}</div><div className="kpi-sub">Non-cancelled order value</div></div>
        <div className="kpi-card highlight"><div className="kpi-label">Platform Revenue (10%)</div><div className="kpi-value">{formatPKR(stats.platformRevenue)}</div><div className="kpi-sub">Seller commission earned</div></div>
        <div className="kpi-card"><div className="kpi-label">Support Chats</div><div className="kpi-value">{stats.totalChats ?? conversations.length}</div><div className="kpi-sub">{stats.totalMessages ?? 0} messages exchanged</div></div>
      </div>

      <div className="tabs mt-8" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'monitor'} className={`tab-btn${tab === 'monitor' ? ' active' : ''}`} onClick={() => setTab('monitor')}>
          <span className="live-dot" />Live User &amp; Reading Monitor
        </button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={`tab-btn${tab === 'orders' ? ' active' : ''}`} onClick={() => setTab('orders')}>Orders ({orders.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'exchanges'} className={`tab-btn${tab === 'exchanges' ? ' active' : ''}`} onClick={() => setTab('exchanges')}>Exchanges ({exchanges.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'chatdesk'} className={`tab-btn${tab === 'chatdesk' ? ' active' : ''}`} onClick={() => setTab('chatdesk')}>💬 Master Chat Monitor ({conversations.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'reports'} className={`tab-btn${tab === 'reports' ? ' active' : ''}`} onClick={() => setTab('reports')}>MIS Reports &amp; Export</button>
      </div>

      {tab === 'monitor' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '1rem' }}>
            <p className="small muted" style={{ margin: 0 }}>
              <span className="live-dot" />Auto-refreshing every 5s · Last synced {lastSync.toLocaleTimeString()} · {activity.length} registered user(s)
            </p>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => loadMonitor().catch(() => push('error', 'Refresh failed.'))}>↻ Refresh Now</button>
              <button type="button" className="btn btn-dark btn-sm" onClick={() => doExport('activity')} disabled={exporting === 'activity'}>{exporting === 'activity' ? 'Exporting…' : 'Export Activity CSV'}</button>
            </div>
          </div>

          <div className="table-wrap">
            <table aria-label="Live user and reading monitor">
              <thead>
                <tr>
                  <th>User</th><th>Role</th><th>Account Status</th><th>Currently Reading</th><th>Page Progress</th><th>Last Viewed Catalog</th><th>Last Action</th><th>Updated</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((r) => {
                  const pct = r.totalPages > 0 ? Math.min(100, Math.round((r.currentPage / r.totalPages) * 100)) : 0;
                  return (
                    <tr key={r.userId}>
                      <td>
                        <b>{r.name}</b>
                        <div className="sub">{r.email}<br />Joined {formatDate(r.createdAt)}</div>
                      </td>
                      <td><span className={`badge ${r.role === 'admin' ? 'badge-purple' : r.role === 'seller' ? 'badge-blue' : 'badge-green'}`}>{r.role}</span></td>
                      <td><span className={`badge ${r.status === 'active' ? 'badge-green' : 'badge-red'}`}>{r.status}</span></td>
                      <td>{r.currentBookTitle}</td>
                      <td style={{ minWidth: 140 }}>
                        {r.totalPages > 0 ? (
                          <>
                            <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                            <div className="sub">Page {r.currentPage} / {r.totalPages} · {pct}%</div>
                          </>
                        ) : <span className="sub">Not reading yet</span>}
                      </td>
                      <td>{r.lastViewedCatalog}</td>
                      <td className="sub" style={{ maxWidth: 220 }}>{r.lastAction}</td>
                      <td className="sub" style={{ whiteSpace: 'nowrap' }}>{timeAgo(r.updatedAt)}</td>
                      <td>
                        {r.role === 'admin' ? (
                          <span className="sub">System account</span>
                        ) : (
                          <button
                            type="button"
                            className={`btn btn-sm ${r.status === 'active' ? 'btn-ghost-danger' : 'btn-primary'}`}
                            onClick={() => toggleStatus(r)}
                          >
                            {r.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="small muted mt-2">
            Tip: open SmartBook in a second browser/tab, log in as a buyer, browse a category and turn reader pages — rows here update within 5 seconds.
          </p>
        </>
      )}

      {tab === 'orders' && (
        <div className="table-wrap">
          <table aria-label="All orders" style={{ minWidth: 980 }}>
            <thead><tr><th>Order</th><th>Buyer &amp; Contact</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Expected Delivery</th><th>Buyer Receipt</th><th>Placed</th><th>Override Status</th></tr></thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan={10} className="muted">No orders in the system yet.</td></tr>}
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.orderNumber}</b><div className="sub">{o.shippingAddress}</div>{o.trackingNote && <div className="sub">Note: {o.trackingNote}</div>}</td>
                  <td>
                    <b>{o.buyerName}</b>
                    <div className="sub">{o.buyerEmail}</div>
                    <div className="sub">{o.buyerPhone ? <>📱 {o.buyerPhone} · <a href={whatsappLink(o.buyerPhone, `Assalam-o-Alaikum ${o.buyerName}, regarding your SmartBook order ${o.orderNumber}.`)} target="_blank" rel="noreferrer">WhatsApp</a></> : 'No phone recorded'}</div>
                  </td>
                  <td>{o.items.map((i) => `${i.title} ×${i.qty}`).join(', ')}</td>
                  <td><b>{formatPKR(o.totalAmount)}</b></td>
                  <td>{o.paymentMethod}</td>
                  <td><span className={`badge ${STATUS_BADGE[o.status] || 'badge-gray'}`}>{o.status}</span></td>
                  <td>{o.expectedDeliveryDate ? <b>{o.expectedDeliveryDate}</b> : <span className="sub">Not set</span>}</td>
                  <td>{o.buyerConfirmedReceived
                    ? <span className="badge badge-green">✓ Received{o.receivedAt ? ` ${formatDate(o.receivedAt)}` : ''}</span>
                    : <span className="badge badge-gray">Pending Receipt</span>}</td>
                  <td className="sub">{formatDate(o.createdAt)}</td>
                  <td>
                    <div className="status-actions">
                      {(['Pending', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'] as const)
                        .filter((st) => st !== o.status)
                        .map((st) => (
                          <button key={st} type="button" className="btn btn-outline btn-sm" onClick={() => setOrderStatus(o.id, st)}>{st}</button>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'exchanges' && (
        <div className="table-wrap">
          <table aria-label="All exchanges">
            <thead><tr><th>Requested Book</th><th>Owner</th><th>Requester</th><th>Offered In Return</th><th>Status</th><th>Created</th><th>Manage</th></tr></thead>
            <tbody>
              {exchanges.length === 0 && <tr><td colSpan={7} className="muted">No exchange requests yet. Visit the <Link to="/exchange">Exchange Marketplace</Link> to create one.</td></tr>}
              {exchanges.map((e) => (
                <tr key={e.id}>
                  <td><b>{e.requestedBookTitle}</b>{e.message && <div className="sub">“{e.message}”</div>}</td>
                  <td>{e.ownerName}</td>
                  <td>{e.requesterName}<div className="sub">{e.requesterEmail}</div></td>
                  <td>{e.offeredBook}</td>
                  <td><span className={`badge ${STATUS_BADGE[e.status] || 'badge-gray'}`}>{e.status}</span></td>
                  <td className="sub">{formatDate(e.createdAt)}</td>
                  <td>
                    <div className="status-actions">
                      {(['Accepted', 'Rejected', 'Completed', 'Pending'] as const)
                        .filter((s) => s !== e.status)
                        .map((s) => (
                          <button key={s} type="button" className="btn btn-outline btn-sm" onClick={() => setExchangeStatus(e.id, s)}>{s}</button>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'chatdesk' && (
        <>
          <p className="muted small">
            Master oversight of every Buyer–Admin support chat (reply live below) and every Buyer–Seller conversation on the platform (monitored live, 2.5s polling).
          </p>
          <div className="cat-chips mt-4">
            {([
              { id: 'all', label: 'All Conversations' },
              { id: 'admin', label: 'Buyer ↔ Admin Support' },
              { id: 'seller', label: 'Buyer ↔ Seller' },
            ] as const).map((f) => (
              <button key={f.id} type="button" className={`cat-chip${chatFilter === f.id ? ' active' : ''}`} onClick={() => setChatFilter(f.id)}>{f.label}</button>
            ))}
          </div>
          {conversations.filter((c) => chatFilter === 'all' || c.staffRole === chatFilter).length === 0 ? (
            <p className="muted mt-4">No conversations in this view yet.</p>
          ) : (
            <div className="chat-dash-wrap mt-4">
              <div className="card" style={{ padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 560, overflowY: 'auto' }}>
                {conversations
                  .filter((c) => chatFilter === 'all' || c.staffRole === chatFilter)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="recipient-row"
                      style={{ borderColor: activeConv?.id === c.id ? 'var(--green)' : undefined, background: activeConv?.id === c.id ? 'var(--green-soft)' : undefined }}
                      onClick={() => setActiveConv(c)}
                    >
                      <span className="recipient-avatar">{c.buyerName.slice(0, 1)}</span>
                      <span className="grow">
                        <b>{c.buyerName}</b> <span className="muted small">↔ {c.staffName}</span>
                        <span className="muted small" style={{ display: 'block' }}>{c.buyerEmail} · {c.bookTitle || 'General support'}</span>
                        <span className="muted small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{c.lastMessage || '—'}</span>
                      </span>
                      <span className={`badge ${c.staffRole === 'admin' ? 'badge-purple' : 'badge-blue'}`}>{c.staffRole}</span>
                      {c.unreadCount > 0 && <span className="chat-unread-badge">{c.unreadCount}</span>}
                    </button>
                  ))}
              </div>
              <div className="chat-dash-panel">
                {activeConv ? (
                  <>
                    <div style={{ padding: '0.7rem 1rem', borderBottom: '1px solid var(--line)', background: '#f4efe4', fontSize: '0.9rem' }}>
                      <b>{activeConv.buyerName}</b> ↔ <b>{activeConv.staffName}</b> ({activeConv.staffRole})
                      {activeConv.bookTitle ? <> · re: <b>{activeConv.bookTitle}</b></> : ''}
                      {activeConv.staffRole === 'seller' && <span className="badge badge-amber" style={{ marginLeft: '0.5rem' }}>Monitored — your replies go to the buyer</span>}
                    </div>
                    <ChatThread conversation={activeConv} pollMs={2500} onRead={loadConversations} />
                  </>
                ) : (
                  <p className="muted small" style={{ padding: '1.2rem' }}>Select a conversation to monitor or join as Support Desk.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'reports' && (
        <>
          <div className="grid-2">
            <div className="card">
              <h3>Sales by category</h3>
              {categorySales.length === 0 ? (
                <p className="muted small mt-2">No completed sales yet — category analytics will appear here after the first orders.</p>
              ) : categorySales.map((c) => (
                <div key={c.category} className="bar-row">
                  <span className="bar-label">{c.category}</span>
                  <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.round((c.revenue / maxRevenue) * 100)}%` }} /></div>
                  <span className="bar-value">{c.units} sold · {formatPKR(c.revenue)}</span>
                </div>
              ))}
            </div>

            <div className="card">
              <h3>Export database reports</h3>
              <p className="muted small">Download live CSV snapshots straight from SQLite for spreadsheets and audits.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '1rem' }}>
                {[
                  { type: 'users', label: 'Users', desc: 'Every registered account, role & status' },
                  { type: 'orders', label: 'Orders', desc: 'All orders with buyers, totals & status' },
                  { type: 'books', label: 'Catalog Books', desc: 'Titles, prices, stock & sellers' },
                  { type: 'activity', label: 'Live Activity', desc: 'Current book & page per user' },
                  { type: 'exchanges', label: 'Exchanges', desc: 'All peer-to-peer trade requests' },
                  { type: 'chats', label: 'Chat Log', desc: 'Every Buyer–Seller/Admin message' },
                  { type: 'notifications', label: 'Notifications', desc: 'In-app, email & WhatsApp order alerts' },
                ].map((r) => (
                  <div key={r.type} className="list-row" style={{ boxShadow: 'none', margin: 0 }}>
                    <div className="grow"><b>{r.label}</b><div className="muted small">{r.desc}</div></div>
                    <button type="button" className="btn btn-dark btn-sm" disabled={exporting === r.type} onClick={() => doExport(r.type)}>
                      {exporting === r.type ? 'Exporting…' : '⬇ Export CSV'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card mt-6">
            <h3>Platform at a glance</h3>
            <div className="order-items mt-2">
              <div className="order-item-row"><span>Buyers / Sellers / Admins</span><span><b>{stats.totalBuyers}</b> / <b>{stats.totalSellers}</b> / 1</span></div>
              <div className="order-item-row"><span>Total exchanges facilitated</span><b>{stats.totalExchanges}</b></div>
              <div className="order-item-row"><span>Gross sales (all time)</span><b>{formatPKR(stats.grossSales)}</b></div>
              <div className="order-item-row"><span>Platform revenue retained (10%)</span><b style={{ color: 'var(--green)' }}>{formatPKR(stats.platformRevenue)}</b></div>
              <div className="order-item-row"><span>Readers active in last 24 hours</span><b>{stats.activeReaders}</b></div>
              <div className="order-item-row"><span>Chat conversations / messages</span><b>{stats.totalChats ?? conversations.length} / {stats.totalMessages ?? '—'}</b></div>
              <div className="order-item-row"><span>Orders awaiting buyer receipt confirmation</span><b>{orders.filter((o) => !o.buyerConfirmedReceived && o.status !== 'Cancelled').length}</b></div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
