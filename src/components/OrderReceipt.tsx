import { DELIVERY_STEPS, formatDate, formatPKR, orderWhatsAppText, whatsappLink, type Order } from '../types';

const STEP_INDEX: Record<string, number> = {
  Pending: 0, Confirmed: 1, Shipped: 2, 'Out for Delivery': 3, Delivered: 4,
};

/** Visual delivery timeline: Order Placed → Confirmed → Shipped → Out for Delivery → Delivered. */
export function DeliveryTimeline({ order }: { order: Order }) {
  if (order.status === 'Cancelled') {
    return <p className="small" style={{ color: 'var(--red)', fontWeight: 700 }}>Order cancelled.</p>;
  }
  const current = STEP_INDEX[order.status] ?? 0;
  return (
    <div className="delivery-steps" role="list" aria-label={`Delivery progress: ${order.status}`}>
      {DELIVERY_STEPS.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'upcoming';
        return (
          <div key={label} className={`delivery-step ${state}`} role="listitem">
            <span className="delivery-dot">{state === 'done' ? '✓' : i + 1}</span>
            <span className="delivery-label">{label}</span>
            {i < DELIVERY_STEPS.length - 1 && <span className="delivery-line" />}
          </div>
        );
      })}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Pending: 'badge-amber', Confirmed: 'badge-blue', Shipped: 'badge-purple',
    'Out for Delivery': 'badge-blue', Delivered: 'badge-green', Cancelled: 'badge-red',
  };
  return <span className={`badge ${map[status] || 'badge-gray'}`}>{status}</span>;
}

/**
 * Order Confirmation Receipt modal/card: shows the simulated Email
 * confirmation plus a 1-click WhatsApp action pre-filled with the order
 * number, book titles, total price, and expected delivery date.
 */
export default function OrderReceipt({ order, onClose }: { order: Order; onClose: () => void }) {
  const titles = order.items.map((i) => `${i.title} ×${i.qty}`).join(', ');
  const eta = order.expectedDeliveryDate || 'to be confirmed by the seller';
  const waHref = whatsappLink(order.buyerPhone, orderWhatsAppText(order));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Order confirmation receipt" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
          <div>
            <h2 style={{ marginBottom: '0.2rem' }}>🧾 Order Confirmation Receipt</h2>
            <p className="muted small" style={{ margin: 0 }}>Order <b style={{ color: 'var(--ink)' }}>{order.orderNumber}</b> · {formatDate(order.createdAt)} · <StatusBadge status={order.status} /></p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close receipt">✕</button>
        </div>

        <div className="order-items mt-4">
          {order.items.map((i) => (
            <div key={i.id} className="order-item-row"><span>{i.title} × {i.qty}</span><span>{formatPKR(i.price * i.qty)}</span></div>
          ))}
        </div>
        <div className="order-item-row mt-2" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.6rem' }}>
          <span>Total ({order.paymentMethod})</span><b style={{ color: 'var(--green)' }}>{formatPKR(order.totalAmount)}</b>
        </div>
        <div className="meta-list mt-4" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
          <div className="meta-item"><div className="m-label">Deliver to</div><div className="m-value" style={{ fontSize: '0.85rem' }}>{order.shippingAddress}</div></div>
          <div className="meta-item"><div className="m-label">WhatsApp</div><div className="m-value">{order.buyerPhone || '—'}</div></div>
          <div className="meta-item"><div className="m-label">Expected delivery</div><div className="m-value">{eta}</div></div>
          <div className="meta-item"><div className="m-label">Receipt confirmed</div><div className="m-value">{order.buyerConfirmedReceived ? `Received ✓ ${order.receivedAt ? formatDate(order.receivedAt) : ''}` : 'Pending receipt'}</div></div>
        </div>

        <div className="grid-2 mt-6">
          <div className="receipt-card">
            <h3 style={{ fontSize: '1rem' }}>✉️ Email Confirmation <span className="badge badge-green">Sent (simulated)</span></h3>
            <p className="small muted">Delivered to <b style={{ color: 'var(--ink)' }}>{order.buyerEmail}</b></p>
            <div className="email-preview">
              <b>Subject:</b> SmartBook Order {order.orderNumber} Confirmed — {titles}<br /><br />
              Assalam-o-Alaikum {order.buyerName},<br />
              Your SmartBook order <b>{order.orderNumber}</b> for <b>{titles}</b> totalling <b>{formatPKR(order.totalAmount)}</b> ({order.paymentMethod}) is {order.status.toLowerCase()}.<br />
              Expected delivery: <b>{eta}</b>. Delivery address: {order.shippingAddress}.<br />
              Track it anytime in My Orders → delivery timeline. Thank you for shopping with SmartBook!
            </div>
          </div>

          <div className="receipt-card">
            <h3 style={{ fontSize: '1rem' }}>💬 WhatsApp Confirmation</h3>
            <p className="small muted">One tap opens WhatsApp to <b style={{ color: 'var(--ink)' }}>{order.buyerPhone || 'your number'}</b> with the order pre-filled.</p>
            {order.buyerPhone ? (
              <a className="btn btn-whatsapp btn-block" href={waHref} target="_blank" rel="noreferrer">
                Send / View on WhatsApp
              </a>
            ) : (
              <p className="small" style={{ color: 'var(--red)' }}>No WhatsApp number on this order.</p>
            )}
            <p className="small muted mt-2" style={{ marginBottom: 0 }}>
              🔔 An in-app notification was also delivered to your bell in the top Navbar.
            </p>
          </div>
        </div>

        <div className="mt-6">
          <DeliveryTimeline order={order} />
          {order.trackingNote && <p className="small muted mt-2">Seller note: “{order.trackingNote}”</p>}
        </div>
      </div>
    </div>
  );
}
