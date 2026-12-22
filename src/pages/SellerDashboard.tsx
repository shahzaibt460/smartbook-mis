import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, trackActivity } from '../api';
import { CATEGORIES, ORDER_STATUSES, formatDate, formatPKR, whatsappLink, type Book, type ChatConversation, type Order } from '../types';
import ChatThread from '../components/ChatThread';
import { StatusBadge } from '../components/OrderReceipt';
import { BookCover, EmptyState, Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

interface Earnings { grossSales: number; netEarnings: number; platformFee: number; unitsSold: number }



const blankForm = {
  title: '', author: '', isbn: '', category: 'Literature', condition: 'New',
  price: '', originalPrice: '', stock: '5', description: '', coverColor: '#14532d',
};

const COVER_COLORS = ['#14532d', '#7c2d12', '#1e3a5f', '#5b21b6', '#713f12', '#0f766e', '#9a3412', '#164e63', '#134e4a', '#581c87', '#1e293b', '#7f1d1d'];

export default function SellerDashboard() {
  const { user } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState<'overview' | 'listings' | 'orders' | 'chats'>('overview');
  const [myBooks, setMyBooks] = useState<Book[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [earnings, setEarnings] = useState<Earnings>({ grossSales: 0, netEarnings: 0, platformFee: 0, unitsSold: 0 });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [orderDrafts, setOrderDrafts] = useState<Record<number, { status: string; date: string; note: string }>>({});
  const [savingOrderId, setSavingOrderId] = useState<number | null>(null);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConv, setActiveConv] = useState<ChatConversation | null>(null);

  const load = async () => {
    try {
      const [b, o] = await Promise.all([
        api<{ books: Book[] }>('/api/books/mine/list'),
        api<{ orders: Order[]; earnings: Earnings }>('/api/orders/seller'),
      ]);
      setMyBooks(b.books); setOrders(o.orders); setEarnings(o.earnings);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not load seller data.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    trackActivity({ lastAction: 'Opened Seller Dashboard' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadConversations = async () => {
    try {
      const d = await api<{ conversations: ChatConversation[] }>('/api/chat/conversations');
      setConversations(d.conversations);
      setActiveConv((cur) => (cur ? d.conversations.find((c) => c.id === cur.id) || cur : d.conversations[0] || null));
    } catch { /* best-effort */ }
  };

  useEffect(() => {
    loadConversations();
    if (tab !== 'chats') return;
    const timer = window.setInterval(loadConversations, 2500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const set = (k: keyof typeof blankForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const resetForm = () => { setForm(blankForm); setEditingId(null); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < 2) { push('error', 'Please enter a book title.'); return; }
    if (form.author.trim().length < 2) { push('error', 'Please enter the author name.'); return; }
    if (!(Number(form.price) > 0)) { push('error', 'Please enter a price greater than zero.'); return; }
    setSaving(true);
    const payload = {
      title: form.title.trim(), author: form.author.trim(), isbn: form.isbn.trim(),
      category: form.category, condition: form.condition,
      price: Number(form.price), originalPrice: Number(form.originalPrice) || Math.round(Number(form.price) * 1.35),
      stock: Math.max(0, Number(form.stock) || 0), description: form.description.trim(), coverColor: form.coverColor,
    };
    try {
      if (editingId) {
        await api(`/api/books/${editingId}`, { method: 'PUT', body: payload });
        push('success', `“${payload.title}” updated.`);
      } else {
        await api('/api/books', { method: 'POST', body: payload });
        push('success', `“${payload.title}” published to the live catalog.`);
      }
      resetForm();
      await load();
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Could not save this listing.');
    } finally { setSaving(false); }
  };

  const startEdit = (b: Book) => {
    setEditingId(b.id);
    setForm({
      title: b.title, author: b.author, isbn: b.isbn || '', category: b.category, condition: b.condition,
      price: String(b.price), originalPrice: String(b.originalPrice || ''), stock: String(b.stock),
      description: b.description || '', coverColor: b.coverColor || '#14532d',
    });
    setTab('listings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (b: Book) => {
    if (!window.confirm(`Delete “${b.title}” from the catalog? This cannot be undone.`)) return;
    setDeletingId(b.id);
    try {
      await api(`/api/books/${b.id}`, { method: 'DELETE' });
      push('success', `“${b.title}” removed from the catalog.`);
      await load();
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Could not delete this listing.');
    } finally { setDeletingId(null); }
  };

  const draftFor = (o: Order) => orderDrafts[o.id] || { status: o.status, date: o.expectedDeliveryDate || '', note: o.trackingNote || '' };
  const setDraft = (o: Order, patch: Partial<{ status: string; date: string; note: string }>) =>
    setOrderDrafts((d) => ({
      ...d,
      [o.id]: Object.assign(
        { status: o.status, date: o.expectedDeliveryDate || '', note: o.trackingNote || '' },
        d[o.id] || {},
        patch,
      ),
    }));

  const saveOrderControls = async (o: Order) => {
    const draft = draftFor(o);
    if (draft.date && !/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) { push('error', 'Expected delivery date must be a valid date.'); return; }
    setSavingOrderId(o.id);
    try {
      const body: Record<string, string> = { status: draft.status, trackingNote: draft.note };
      if (draft.date) body.expectedDeliveryDate = draft.date;
      await api(`/api/orders/${o.id}/status`, { method: 'PUT', body });
      push('success', `Order ${o.orderNumber} updated → ${draft.status}${draft.date ? ` · ETA ${draft.date}` : ''}. Buyer notified in-app, by email & WhatsApp.`);
      setOrderDrafts((d) => { const next = { ...d }; delete next[o.id]; return next; });
      await load();
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Could not update that order.');
    } finally { setSavingOrderId(null); }
  };

  if (!user) return null;
  if (loading) return <div className="container"><Spinner label="Loading your seller dashboard…" /></div>;

  const inventoryValue = myBooks.reduce((s, b) => s + b.price * b.stock, 0);
  const pendingOrders = orders.filter((o) => o.status === 'Pending').length;

  return (
    <div className="container page">
      <p className="small muted" style={{ margin: 0 }}>Seller Dashboard</p>
      <h1 className="section-title">Your Bookstore, {user.name.split(' ')[0]}</h1>
      <p className="section-sub">{user.email} · Publishing here puts books in the live catalog instantly.</p>

      <div className="tabs mt-6" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'overview'} className={`tab-btn${tab === 'overview' ? ' active' : ''}`} onClick={() => setTab('overview')}>Overview &amp; Earnings</button>
        <button type="button" role="tab" aria-selected={tab === 'listings'} className={`tab-btn${tab === 'listings' ? ' active' : ''}`} onClick={() => setTab('listings')}>My Listings ({myBooks.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={`tab-btn${tab === 'orders' ? ' active' : ''}`} onClick={() => setTab('orders')}>Orders ({orders.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'chats'} className={`tab-btn${tab === 'chats' ? ' active' : ''}`} onClick={() => setTab('chats')}>💬 Customer Messages{conversations.reduce((a, c) => a + c.unreadCount, 0) > 0 ? ` (${conversations.reduce((a, c) => a + c.unreadCount, 0)})` : ''}</button>
      </div>

      {tab === 'overview' && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card highlight"><div className="kpi-label">Net earnings</div><div className="kpi-value">{formatPKR(earnings.netEarnings)}</div><div className="kpi-sub">After 10% SmartBook platform fee</div></div>
            <div className="kpi-card"><div className="kpi-label">Gross sales</div><div className="kpi-value">{formatPKR(earnings.grossSales)}</div><div className="kpi-sub">Commission paid: {formatPKR(earnings.platformFee)}</div></div>
            <div className="kpi-card"><div className="kpi-label">Units sold</div><div className="kpi-value">{earnings.unitsSold}</div><div className="kpi-sub">Across {orders.length} order(s)</div></div>
            <div className="kpi-card"><div className="kpi-label">Active listings</div><div className="kpi-value">{myBooks.length}</div><div className="kpi-sub">Inventory worth {formatPKR(inventoryValue)}</div></div>
            <div className="kpi-card"><div className="kpi-label">Pending orders</div><div className="kpi-value">{pendingOrders}</div><div className="kpi-sub">Awaiting your confirmation</div></div>
            <div className="kpi-card"><div className="kpi-label">Unread buyer messages</div><div className="kpi-value">{conversations.reduce((a, c) => a + c.unreadCount, 0)}</div><div className="kpi-sub">Customer Messages tab</div></div>
            <div className="kpi-card"><div className="kpi-label">Pending buyer receipt</div><div className="kpi-value">{orders.filter((o) => !o.buyerConfirmedReceived && o.status !== 'Cancelled').length}</div><div className="kpi-sub">Parcels awaiting buyer confirmation</div></div>
          </div>

          <div className="grid-2 mt-6">
            <div className="card">
              <h3>Quick actions</h3>
              <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', marginTop: '0.8rem' }}>
                <button type="button" className="btn btn-primary" onClick={() => { resetForm(); setTab('listings'); }}>+ Publish a Book</button>
                <button type="button" className="btn btn-outline" onClick={() => setTab('orders')}>Review Orders</button>
                <Link to="/exchange" className="btn btn-outline">Exchange Requests</Link>
              </div>
              <p className="small muted mt-4">New and second-hand books both welcome — set condition honestly (New / Like New / Good / Fair) and buyers will trust your listings.</p>
            </div>
            <div className="card">
              <h3>How your earnings work</h3>
              <p className="small muted mt-2">
                Gross Sales is everything buyers paid for your books. SmartBook retains a 10% platform fee, so Net Earnings = 90% of gross on non-cancelled orders. Cancelled orders restock automatically.
              </p>
              <div className="order-item-row mt-2"><span>Gross sales</span><b>{formatPKR(earnings.grossSales)}</b></div>
              <div className="order-item-row mt-2"><span>Platform fee (10%)</span><span>− {formatPKR(earnings.platformFee)}</span></div>
              <div className="order-item-row mt-2" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.6rem' }}><span><b>Net earnings</b></span><b style={{ color: 'var(--green)' }}>{formatPKR(earnings.netEarnings)}</b></div>
            </div>
          </div>
        </>
      )}

      {tab === 'listings' && (
        <>
          <form className="card" onSubmit={submit}>
            <h3>{editingId ? 'Edit listing' : 'Publish a new book'}</h3>
            <div className="grid-2 mt-4">
              <div className="field"><label htmlFor="title">Title *</label><input id="title" className="input" value={form.title} onChange={set('title')} placeholder="e.g. The Design of Everyday Things" /></div>
              <div className="field"><label htmlFor="author">Author *</label><input id="author" className="input" value={form.author} onChange={set('author')} placeholder="e.g. Don Norman" /></div>
              <div className="field"><label htmlFor="isbn">ISBN</label><input id="isbn" className="input" value={form.isbn} onChange={set('isbn')} placeholder="978-…" /></div>
              <div className="field">
                <label htmlFor="cat">Category</label>
                <select id="cat" className="input" value={form.category} onChange={set('category')}>
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cond">Condition</label>
                <select id="cond" className="input" value={form.condition} onChange={set('condition')}>
                  {['New', 'Like New', 'Good', 'Fair'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="stock">Stock (copies)</label><input id="stock" type="number" min={0} className="input" value={form.stock} onChange={set('stock')} /></div>
              <div className="field"><label htmlFor="price">Price (PKR) *</label><input id="price" type="number" min={1} className="input" value={form.price} onChange={set('price')} placeholder="e.g. 1200" /></div>
              <div className="field"><label htmlFor="oprice">Original price (PKR, for discount badge)</label><input id="oprice" type="number" min={0} className="input" value={form.originalPrice} onChange={set('originalPrice')} placeholder="Optional" /></div>
            </div>
            <div className="field">
              <label htmlFor="desc">Description</label>
              <textarea id="desc" className="input" rows={3} value={form.description} onChange={set('description')} placeholder="condition notes, edition, binding, why this copy is great…" />
            </div>
            <div className="field">
              <label>Cover colour</label>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                {COVER_COLORS.map((c) => (
                  <button key={c} type="button" aria-label={`Cover colour ${c}`} onClick={() => setForm((f) => ({ ...f, coverColor: c }))}
                    style={{ width: 34, height: 34, borderRadius: 9, background: c, border: form.coverColor === c ? '3px solid var(--ink)' : '2px solid transparent', cursor: 'pointer' }} />
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Publish to Catalog'}
              </button>
              {editingId && <button type="button" className="btn btn-outline" onClick={resetForm}>Cancel Edit</button>}
            </div>
          </form>

          <h2 className="section-title mt-8" style={{ fontSize: '1.35rem' }}>Your listings</h2>
          {myBooks.length === 0 ? (
            <div className="mt-4"><EmptyState title="No listings yet">Publish your first book with the form above — it goes live in Browse immediately.</EmptyState></div>
          ) : (
            <div className="mt-4" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {myBooks.map((b) => (
                <div key={b.id} className="list-row">
                  <BookCover book={b} size="sm" />
                  <div className="grow">
                    <Link to={`/book/${b.id}`}><b>{b.title}</b></Link>
                    <div className="muted small">{b.author} · {b.category} · {b.condition}</div>
                    <div className="small"><b style={{ color: 'var(--green)' }}>{formatPKR(b.price)}</b> · {b.stock} in stock</div>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(b)}>Edit</button>
                  <button type="button" className="btn btn-ghost-danger btn-sm" disabled={deletingId === b.id} onClick={() => remove(b)}>
                    {deletingId === b.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'orders' && (
        <>
          {orders.length === 0 ? (
            <EmptyState title="No incoming orders yet" action={<Link to="/browse" className="btn btn-outline">See the catalog as buyers do</Link>}>
              When a buyer checks out, their order appears here with full contact details. Move it Pending → Confirmed → Shipped → Out for Delivery → Delivered, set the Expected Delivery Date, and add tracking notes — the buyer is notified instantly.
            </EmptyState>
          ) : orders.map((o) => {
            const myItems = o.items.filter((i) => i.sellerId === user.id);
            const myTotal = myItems.reduce((sum, i) => sum + i.price * i.qty, 0);
            const draft = draftFor(o);
            const wa = o.buyerPhone ? whatsappLink(o.buyerPhone, `Assalam-o-Alaikum ${o.buyerName}, your SmartBook order ${o.orderNumber} is ${o.status}. Books: ${o.items.map((i) => i.title).join(', ')}. Expected delivery: ${o.expectedDeliveryDate || 'to be confirmed'}.`) : '';
            return (
              <div key={o.id} className="order-card">
                <div className="order-head">
                  <span className="num">{o.orderNumber}</span>
                  <span style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    {o.buyerConfirmedReceived
                      ? <span className="badge badge-green">✓ Buyer Received {o.receivedAt ? formatDate(o.receivedAt) : ''}</span>
                      : <span className="badge badge-gray">Pending Receipt</span>}
                    <StatusBadge status={o.status} />
                  </span>
                </div>

                <div className="contact-grid">
                  <div><div className="c-label">Buyer Full Name</div><b>{o.buyerName}</b></div>
                  <div><div className="c-label">Buyer Email / Gmail</div><a href={`mailto:${o.buyerEmail}`}>{o.buyerEmail}</a></div>
                  <div><div className="c-label">Phone / WhatsApp</div>{o.buyerPhone ? <><b>{o.buyerPhone}</b> · <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a></> : '—'}</div>
                  <div><div className="c-label">Shipping Address</div>{o.shippingAddress}</div>
                  <div><div className="c-label">Payment Method</div>{o.paymentMethod}</div>
                  <div><div className="c-label">Order Total</div><b>{formatPKR(o.totalAmount)}</b> <span className="muted small">(your portion {formatPKR(myTotal)})</span></div>
                  <div><div className="c-label">Placed</div>{formatDate(o.createdAt)}</div>
                  <div><div className="c-label">Expected Delivery</div><b>{o.expectedDeliveryDate || 'Not set yet'}</b></div>
                </div>

                <div className="order-items mt-4">
                  <p className="small" style={{ fontWeight: 700, marginBottom: '0.3rem' }}>Ordered Books</p>
                  {myItems.map((it) => (
                    <div key={it.id} className="order-item-row"><span>{it.title} × {it.qty}</span><span>{formatPKR(it.price * it.qty)}</span></div>
                  ))}
                </div>

                <div className="order-controls">
                  <div className="field">
                    <label htmlFor={`status-${o.id}`}>Order Status</label>
                    <select id={`status-${o.id}`} className="input" value={draft.status} onChange={(e) => setDraft(o, { status: e.target.value })}>
                      {ORDER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`date-${o.id}`}>Expected Delivery Date</label>
                    <input id={`date-${o.id}`} type="date" className="input" value={draft.date} onChange={(e) => setDraft(o, { date: e.target.value })} />
                  </div>
                  <div className="field" style={{ flex: '1 1 260px' }}>
                    <label htmlFor={`note-${o.id}`}>Tracking Note (shown to buyer)</label>
                    <input id={`note-${o.id}`} className="input" value={draft.note} onChange={(e) => setDraft(o, { note: e.target.value })} placeholder="e.g. Handed to TCS, tracking SMS sent" maxLength={500} />
                  </div>
                </div>
                <div className="status-actions mt-4">
                  <button type="button" className="btn btn-primary btn-sm" disabled={savingOrderId === o.id} onClick={() => saveOrderControls(o)}>
                    {savingOrderId === o.id ? 'Saving…' : 'Save Status, Date & Note'}
                  </button>
                  {o.buyerPhone && <a className="btn btn-whatsapp btn-sm" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp Buyer</a>}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => { setTab('chats'); }}>Message Buyer</button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {tab === 'chats' && (
        <>
          <p className="muted small">Buyer messages arrive here live (2.5s polling). Pick a conversation and reply — the buyer sees it instantly in their floating chatbox.</p>
          {conversations.length === 0 ? (
            <div className="mt-4"><EmptyState title="No customer messages yet">When a buyer taps “Chat with Seller” on one of your books, or opens the floating chat, their message lands here.</EmptyState></div>
          ) : (
            <div className="chat-dash-wrap mt-4">
              <div className="card" style={{ padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 560, overflowY: 'auto' }}>
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="recipient-row"
                    style={{ borderColor: activeConv?.id === c.id ? 'var(--green)' : undefined, background: activeConv?.id === c.id ? 'var(--green-soft)' : undefined }}
                    onClick={() => setActiveConv(c)}
                  >
                    <span className="recipient-avatar">{c.buyerName.slice(0, 1)}</span>
                    <span className="grow">
                      <b>{c.buyerName}</b>
                      <span className="muted small" style={{ display: 'block' }}>{c.buyerEmail}</span>
                      <span className="muted small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>
                        {c.bookTitle ? `${c.bookTitle} · ` : ''}{c.lastMessage || '—'}
                      </span>
                    </span>
                    {c.unreadCount > 0 && <span className="chat-unread-badge">{c.unreadCount}</span>}
                  </button>
                ))}
              </div>
              <div className="chat-dash-panel">
                {activeConv ? (
                  <ChatThread conversation={activeConv} pollMs={2500} onRead={loadConversations} />
                ) : (
                  <p className="muted small" style={{ padding: '1.2rem' }}>Select a customer conversation.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
