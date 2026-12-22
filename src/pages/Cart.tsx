import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { formatPKR, type Book, type Order } from '../types';
import OrderReceipt from '../components/OrderReceipt';
import { BookCover, EmptyState } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useCart, useToast } from '../context/AppContext';

export default function Cart() {
  const { items, setQty, remove, clear, total, count } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { push } = useToast();

  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [address, setAddress] = useState('');
  const [buyerEmail, setBuyerEmail] = useState(user?.email || '');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [placing, setPlacing] = useState(false);
  const [stockMap, setStockMap] = useState<Record<number, Book>>({});

  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        items.map((i) => api<{ book: Book }>(`/api/books/${i.bookId}`, { auth: false }).catch(() => null)),
      );
      if (cancelled) return;
      const map: Record<number, Book> = {};
      entries.forEach((e) => { if (e) map[e.book.id] = e.book; });
      setStockMap(map);
    })();
    return () => { cancelled = true; };
  }, [items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const deliveryFee = 0;
  const grandTotal = total + deliveryFee;

  useEffect(() => { if (user && !buyerEmail) setBuyerEmail(user.email); }, [user, buyerEmail]);

  const checkout = async () => {
    if (!user) { navigate('/login', { state: { from: '/cart' } }); return; }
    if (address.trim().length < 8) { push('error', 'Please enter a full delivery address so the seller can reach you.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) { push('error', 'Please enter a valid email — your confirmation receipt is sent there.'); return; }
    const phoneDigits = buyerPhone.replace(/[^0-9]/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) { push('error', 'Please enter a valid WhatsApp number (e.g. 0300 1234567) so the seller can reach you.'); return; }
    setPlacing(true);
    try {
      const order = await api<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ bookId: i.bookId, qty: i.qty })),
          paymentMethod, shippingAddress: address.trim(),
          buyerEmail: buyerEmail.trim(), buyerPhone: buyerPhone.trim(),
        },
      });
      clear();
      push('success', `Order ${order.order.orderNumber} placed! Confirmation sent to ${order.order.buyerEmail} and your WhatsApp.`);
      setPlacedOrder(order.order);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Checkout failed.');
    } finally { setPlacing(false); }
  };

  return (
    <div className="container page">
      <h1 className="section-title">Your Cart</h1>
      <p className="section-sub">{count} item{count === 1 ? '' : 's'} · checkout creates a real order and reserves stock.</p>

      {items.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="Your cart is empty" action={<Link to="/browse" className="btn btn-primary">Browse Books</Link>}>
            Add books from the catalog, then check out here. Your cart is saved on this device.
          </EmptyState>
        </div>
      ) : (
        <div className="grid-2 mt-6" style={{ gridTemplateColumns: '1.5fr 1fr', alignItems: 'start' }}>
          <div>
            {items.map((i) => {
              const live = stockMap[i.bookId];
              const stock = live ? live.stock : null;
              return (
                <div key={i.bookId} className="list-row">
                  {live ? <Link to={`/book/${i.bookId}`}><BookCover book={live} size="sm" /></Link>
                    : <div style={{ width: 64, height: 64, borderRadius: 8, background: i.coverColor }} />}
                  <div className="grow">
                    <Link to={`/book/${i.bookId}`}><b>{i.title}</b></Link>
                    <div className="muted small">{formatPKR(i.price)} each{stock !== null && <> · {stock} in stock</>}</div>
                    {stock !== null && stock < i.qty && <div className="small" style={{ color: 'var(--red)', fontWeight: 700 }}>Only {stock} available — lower the quantity.</div>}
                  </div>
                  <span className="qty-picker">
                    <button type="button" aria-label="Decrease" onClick={() => setQty(i.bookId, i.qty - 1)}>−</button>
                    <span>{i.qty}</span>
                    <button type="button" aria-label="Increase" onClick={() => setQty(i.bookId, i.qty + 1)}>+</button>
                  </span>
                  <b style={{ minWidth: 90, textAlign: 'right' }}>{formatPKR(i.price * i.qty)}</b>
                  <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => { remove(i.bookId); push('info', `Removed “${i.title}” from cart.`); }}>Remove</button>
                </div>
              );
            })}
            <Link to="/browse" className="btn btn-outline mt-2">← Continue browsing</Link>
          </div>

          <div className="card" style={{ position: 'sticky', top: '5.5rem' }}>
            <h3>Order Summary</h3>
            <div className="order-item-row mt-4"><span>Subtotal</span><span>{formatPKR(total)}</span></div>
            <div className="order-item-row mt-2"><span>Delivery</span><span>{deliveryFee === 0 ? 'Free' : formatPKR(deliveryFee)}</span></div>
            <div className="order-item-row mt-2" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.7rem', fontWeight: 800, fontSize: '1.1rem' }}>
              <span>Total</span><span style={{ color: 'var(--green)' }}>{formatPKR(grandTotal)}</span>
            </div>

            <div className="field mt-6">
              <label htmlFor="pay">Payment method</label>
              <select id="pay" className="input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option>Cash on Delivery</option>
                <option>EasyPaisa</option>
                <option>JazzCash</option>
                <option>Bank Transfer</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="addr">Delivery Address *</label>
              <textarea id="addr" className="input" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / street / area, City" />
            </div>
            <div className="field">
              <label htmlFor="email">Email for confirmation receipt *</label>
              <input id="email" type="email" className="input" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} placeholder="you@gmail.com" />
              <div className="hint">Your order receipt is emailed here (simulated) and mirrored to your in-app bell.</div>
            </div>
            <div className="field">
              <label htmlFor="phone">WhatsApp Phone Number *</label>
              <input id="phone" type="tel" className="input" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="0300 1234567" />
              <div className="hint">Sellers use this for delivery updates. You will get a 1-click WhatsApp receipt after ordering.</div>
            </div>

            {!user && (
              <div className="alert alert-info">You need an account to place an order. <Link to="/login" state={{ from: '/cart' }}>Log in</Link> or <Link to="/signup">sign up</Link> — your cart will be waiting.</div>
            )}
            <button type="button" className="btn btn-primary btn-block" disabled={placing} onClick={checkout}>
              {placing ? 'Placing order…' : `Place Order · ${formatPKR(grandTotal)}`}
            </button>
            <p className="small muted mt-2 text-center">Stock is deducted the moment your order is placed. Sellers then Confirm → Ship → Out for Delivery → Deliver.</p>
          </div>
        </div>
      )}

      {placedOrder && (
        <OrderReceipt
          order={placedOrder}
          onClose={() => { setPlacedOrder(null); navigate('/dashboard/buyer', { state: { tab: 'orders' } }); }}
        />
      )}
    </div>
  );
}
