import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { formatPKR, type Book } from '../types';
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

  const checkout = async () => {
    if (!user) { navigate('/login', { state: { from: '/cart' } }); return; }
    if (address.trim().length < 8) { push('error', 'Please enter a full delivery address so the seller can reach you.'); return; }
    setPlacing(true);
    try {
      const order = await api<{ order: { orderNumber: string } }>('/api/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ bookId: i.bookId, qty: i.qty })),
          paymentMethod, shippingAddress: address.trim(),
        },
      });
      clear();
      push('success', `Order ${order.order.orderNumber} placed! The seller will confirm it shortly.`);
      navigate('/dashboard/buyer', { state: { tab: 'orders' } });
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
              <label htmlFor="addr">Delivery address *</label>
              <textarea id="addr" className="input" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / street / area, City — and a phone number if possible" />
            </div>

            {!user && (
              <div className="alert alert-info">You need an account to place an order. <Link to="/login" state={{ from: '/cart' }}>Log in</Link> or <Link to="/signup">sign up</Link> — your cart will be waiting.</div>
            )}
            <button type="button" className="btn btn-primary btn-block" disabled={placing} onClick={checkout}>
              {placing ? 'Placing order…' : `Place Order · ${formatPKR(grandTotal)}`}
            </button>
            <p className="small muted mt-2 text-center">Stock is deducted the moment your order is placed. Sellers then Confirm → Ship → Deliver.</p>
          </div>
        </div>
      )}
    </div>
  );
}
