import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, trackActivity } from '../api';
import { formatDate, formatPKR, type Book, type Bookmark, type Exchange, type Order, type ReadingProgress } from '../types';
import { BookCover, EmptyState, Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

const STATUS_BADGE: Record<string, string> = {
  Pending: 'badge-amber', Confirmed: 'badge-blue', Shipped: 'badge-purple',
  Delivered: 'badge-green', Cancelled: 'badge-red',
  Accepted: 'badge-green', Rejected: 'badge-red', Completed: 'badge-blue',
};

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'My Orders' },
  { id: 'exchanges', label: 'Exchanges' },
  { id: 'library', label: 'Library & Goals' },
  { id: 'recommendations', label: 'Recommendations' },
];

export default function BuyerDashboard() {
  const { user, refreshUser } = useAuth();
  const { push } = useToast();
  const location = useLocation() as { state?: { tab?: string } };

  const [tab, setTab] = useState(location.state?.tab || 'overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [progress, setProgress] = useState<ReadingProgress[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [recommendations, setRecommendations] = useState<Book[]>([]);
  const [basedOn, setBasedOn] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [goal, setGoal] = useState(user?.dailyGoalPages || 20);
  const [savingGoal, setSavingGoal] = useState(false);

  const load = async () => {
    try {
      const [o, ex, pr, bm, rec] = await Promise.all([
        api<{ orders: Order[] }>('/api/orders/my'),
        api<{ exchanges: Exchange[] }>('/api/exchanges/my'),
        api<{ progress: ReadingProgress[] }>('/api/progress/my'),
        api<{ bookmarks: Bookmark[] }>('/api/bookmarks/my'),
        api<{ recommendations: Book[]; basedOn: string[] }>('/api/recommendations'),
      ]);
      setOrders(o.orders); setExchanges(ex.exchanges); setProgress(pr.progress);
      setBookmarks(bm.bookmarks); setRecommendations(rec.recommendations); setBasedOn(rec.basedOn || []);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not load your dashboard.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    trackActivity({ lastAction: 'Opened Buyer Dashboard' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (location.state?.tab) setTab(location.state.tab); }, [location.state]);

  const saveGoal = async () => {
    const pages = Math.max(1, Math.min(500, Number(goal) || 20));
    setSavingGoal(true);
    try {
      await api('/api/auth/goal', { method: 'PUT', body: { dailyGoalPages: pages } });
      await refreshUser();
      push('success', `Daily reading goal set to ${pages} pages.`);
      trackActivity({ lastAction: `Set daily reading goal to ${pages} pages` });
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not save your goal.');
    } finally { setSavingGoal(false); }
  };

  const setExchangeStatus = async (id: number, status: Exchange['status']) => {
    try {
      await api(`/api/exchanges/${id}/status`, { method: 'PUT', body: { status } });
      push('success', `Exchange ${status.toLowerCase()}.`);
      load();
    } catch (e) { push('error', e instanceof Error ? e.message : 'Update failed.'); }
  };

  if (!user) return null;
  if (loading) return <div className="container"><Spinner label="Loading your dashboard…" /></div>;

  const spent = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.totalAmount, 0);
  const ownedCount = new Set(orders.filter((o) => o.status !== 'Cancelled').flatMap((o) => o.items.map((i) => i.bookId))).size;
  const today = new Date().toISOString().slice(0, 10);
  const pagesToday = progress.filter((p) => p.lastReadDate === today).reduce((s, p) => s + p.pagesReadToday, 0);
  const goalPct = Math.min(100, Math.round((pagesToday / Math.max(1, user.dailyGoalPages)) * 100));

  return (
    <div className="container page">
      <p className="small muted" style={{ margin: 0 }}>Buyer / Reader Dashboard</p>
      <h1 className="section-title">Assalam-o-Alaikum, {user.name.split(' ')[0]} 👋</h1>
      <p className="section-sub">{user.email} · Member since {formatDate(user.createdAt)}</p>

      <div className="tabs mt-6" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`tab-btn${tab === t.id ? ' active' : ''}`}
            onClick={() => { setTab(t.id); trackActivity({ lastAction: `Buyer dashboard tab: ${t.label}` }); }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card"><div className="kpi-label">Total spent</div><div className="kpi-value">{formatPKR(spent)}</div><div className="kpi-sub">Across {orders.length} order(s)</div></div>
            <div className="kpi-card"><div className="kpi-label">Books owned</div><div className="kpi-value">{ownedCount}</div><div className="kpi-sub">Available in your Library</div></div>
            <div className="kpi-card"><div className="kpi-label">Exchanges</div><div className="kpi-value">{exchanges.length}</div><div className="kpi-sub">{exchanges.filter((e) => e.status === 'Pending').length} pending</div></div>
            <div className="kpi-card highlight"><div className="kpi-label">Today&apos;s reading</div><div className="kpi-value">{pagesToday} / {user.dailyGoalPages}</div><div className="kpi-sub">pages · goal {goalPct}% complete</div></div>
          </div>

          <div className="card mt-6">
            <h3>Today&apos;s reading goal</h3>
            <div className="progress-bar mt-2" style={{ maxWidth: 480 }}><div className="progress-fill" style={{ width: `${goalPct}%` }} /></div>
            <p className="small muted mt-2">{pagesToday} of {user.dailyGoalPages} pages read today. Open any book in the Library and turn pages to grow this number.</p>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="goal">Daily goal (pages)</label>
                <input id="goal" type="number" min={1} max={500} className="input" style={{ width: 130 }} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
              </div>
              <button type="button" className="btn btn-primary" disabled={savingGoal} onClick={saveGoal}>{savingGoal ? 'Saving…' : 'Save Goal'}</button>
              <Link to="/browse" className="btn btn-outline">Browse &amp; Buy</Link>
              <Link to="/library" className="btn btn-outline">Open Library</Link>
            </div>
          </div>

          {recommendations.length > 0 && (
            <div className="card mt-6">
              <h3>Picked for you</h3>
              <p className="muted small">Based on {basedOn.length ? basedOn.join(', ') : 'your reading so far'} — SmartBook ranks the catalog around what you buy and read.</p>
              <div className="mt-2">
                {recommendations.slice(0, 3).map((b) => (
                  <div key={b.id} className="list-row" style={{ boxShadow: 'none' }}>
                    <BookCover book={b} size="sm" />
                    <div className="grow"><Link to={`/book/${b.id}`}><b>{b.title}</b></Link><div className="muted small">{b.author} · {b.category}</div></div>
                    <b>{formatPKR(b.price)}</b>
                    <Link to={`/book/${b.id}`} className="btn btn-outline btn-sm">View</Link>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-outline btn-sm mt-2" onClick={() => setTab('recommendations')}>See all recommendations</button>
            </div>
          )}
        </>
      )}

      {tab === 'orders' && (
        <>
          {orders.length === 0 ? (
            <EmptyState title="No orders yet" action={<Link to="/browse" className="btn btn-primary">Browse &amp; Buy Books</Link>}>
              When you check out, your order will appear here with live status updates from the seller.
            </EmptyState>
          ) : orders.map((o) => (
            <div key={o.id} className="order-card">
              <div className="order-head">
                <span className="num">{o.orderNumber}</span>
                <span className={`badge ${STATUS_BADGE[o.status] || 'badge-gray'}`}>{o.status}</span>
              </div>
              <div className="order-items">
                {o.items.map((it) => (
                  <div key={it.id} className="order-item-row">
                    <span><Link to={`/book/${it.bookId}`}>{it.title}</Link> × {it.qty}</span>
                    <span>{formatPKR(it.price * it.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="order-items mt-2 small muted">
                <div className="order-item-row"><span>Payment: {o.paymentMethod}</span><span>Placed {formatDate(o.createdAt)}</span></div>
                <div className="order-item-row"><span>Deliver to: {o.shippingAddress}</span><b style={{ color: 'var(--ink)' }}>Total {formatPKR(o.totalAmount)}</b></div>
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'exchanges' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
            <p className="muted" style={{ margin: 0 }}>Trade books with other members. Owners accept or reject; complete the swap when books change hands.</p>
            <Link to="/exchange" className="btn btn-primary btn-sm">+ New Exchange Request</Link>
          </div>
          {exchanges.length === 0 ? (
            <div className="mt-4"><EmptyState title="No exchanges yet" action={<Link to="/exchange" className="btn btn-primary">Visit Exchange Marketplace</Link>}>Offer one of your books and request a title from another member.</EmptyState></div>
          ) : exchanges.map((e) => (
            <div key={e.id} className="order-card mt-4">
              <div className="order-head">
                <span className="num">“{e.requestedBookTitle}”</span>
                <span className={`badge ${STATUS_BADGE[e.status] || 'badge-gray'}`}>{e.status}</span>
              </div>
              <p className="small muted">
                {e.ownerId === user.id
                  ? <>Requested by <b style={{ color: 'var(--ink)' }}>{e.requesterName}</b> — offering “{e.offeredBook}”</>
                  : <>You offered “{e.offeredBook}” to <b style={{ color: 'var(--ink)' }}>{e.ownerName}</b></>}
              </p>
              {e.message && <p className="small muted">“{e.message}”</p>}
              <div className="status-actions mt-2">
                {e.status === 'Pending' && e.ownerId === user.id && (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setExchangeStatus(e.id, 'Accepted')}>Accept</button>
                    <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => setExchangeStatus(e.id, 'Rejected')}>Reject</button>
                  </>
                )}
                {e.status === 'Accepted' && (
                  <button type="button" className="btn btn-dark btn-sm" onClick={() => setExchangeStatus(e.id, 'Completed')}>Mark Completed</button>
                )}
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'library' && (
        <>
          <div className="grid-2">
            <div className="card">
              <h3>Reading progress</h3>
              {progress.length === 0 ? (
                <p className="muted small mt-2">No progress yet. Open any book in the <Link to="/library">Digital Library</Link> and turn a page — it saves automatically.</p>
              ) : progress.map((p) => {
                const pct = p.totalPages ? Math.min(100, Math.round((p.currentPage / p.totalPages) * 100)) : 0;
                return (
                  <div key={p.bookId} className="mt-2" style={{ borderBottom: '1px solid var(--line)', paddingBottom: '0.7rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                      <Link to={`/reader/${p.bookId}`}><b>{p.bookTitle}</b></Link>
                      <span className="small muted">{p.currentPage}/{p.totalPages} · {pct}%</span>
                    </div>
                    <div className="progress-bar mt-2"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
            <div className="card">
              <h3>Bookmarks &amp; notes</h3>
              {bookmarks.length === 0 ? (
                <p className="muted small mt-2">No bookmarks yet. In the reader, use “Save Bookmark” on any page to pin it here with a note.</p>
              ) : bookmarks.slice(0, 6).map((bm) => (
                <div key={bm.id} style={{ borderBottom: '1px solid var(--line)', padding: '0.6rem 0' }}>
                  <Link to={`/reader/${bm.bookId}`}><b>{bm.bookTitle}</b></Link> <span className="muted small">— page {bm.page}</span>
                  {bm.note && <div className="small muted">“{bm.note}”</div>}
                </div>
              ))}
              <Link to="/library" className="btn btn-outline btn-sm mt-4">Open Full Library</Link>
            </div>
          </div>

          <div className="card mt-6">
            <h3>Daily page goal</h3>
            <p className="muted small">Pages read today count automatically as you turn pages in the reader. Goal: <b>{user.dailyGoalPages} pages</b> · Read today: <b>{pagesToday}</b></p>
            <div className="progress-bar mt-2" style={{ maxWidth: 480 }}><div className={`progress-fill${goalPct >= 100 ? '' : ' amber'}`} style={{ width: `${goalPct}%` }} /></div>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap', marginTop: '1rem' }}>
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="goal2">New daily goal</label>
                <input id="goal2" type="number" min={1} max={500} className="input" style={{ width: 130 }} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
              </div>
              <button type="button" className="btn btn-primary" disabled={savingGoal} onClick={saveGoal}>{savingGoal ? 'Saving…' : 'Update Goal'}</button>
            </div>
          </div>
        </>
      )}

      {tab === 'recommendations' && (
        <>
          <p className="muted">Personalized from your orders and reading history{basedOn.length ? <> — strongest signals: <b>{basedOn.join(', ')}</b></> : ''}.</p>
          {recommendations.length === 0 ? (
            <EmptyState title="No recommendations yet" action={<Link to="/browse" className="btn btn-primary">Browse the Catalog</Link>}>
              Buy or read a few books and SmartBook will learn what to suggest next.
            </EmptyState>
          ) : (
            <div className="book-grid mt-4">
              {recommendations.map((b) => (
                <div key={b.id} className="card" style={{ padding: '1rem' }}>
                  <Link to={`/book/${b.id}`}><BookCover book={b} /></Link>
                  <h3 className="mt-4" style={{ fontSize: '1rem' }}>{b.title}</h3>
                  <p className="muted small" style={{ margin: 0 }}>{b.author} · {b.category}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.7rem' }}>
                    <b style={{ color: 'var(--green)' }}>{formatPKR(b.price)}</b>
                    <Link to={`/book/${b.id}`} className="btn btn-outline btn-sm">View</Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
