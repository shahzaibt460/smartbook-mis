import { Router } from 'express';
import { asc, desc, eq } from 'drizzle-orm';
import { db, sqlite } from '../db/db';
import { books, orderItems, orders } from '../db/schema';
import { requireAuth, requireRole, touchActivity } from '../middleware/auth';
import { notifyBuyerOrder, notifyUser } from './notifications';
import { users } from '../db/schema';

const router = Router();
const STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'] as const;

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}
function isValidDateStr(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
}

function orderNumber() {
  return `SB-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
}

function withItems(order: typeof orders.$inferSelect) {
  const items = db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).all();
  return { ...order, items, buyerConfirmedReceived: order.buyerConfirmedReceived === 1 };
}

function sellerIdsOf(orderId: number): number[] {
  return [...new Set(db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all().map((i) => i.sellerId))];
}

// Buyer creates a real order; stock is deducted transactionally.
router.post('/', requireAuth, requireRole('buyer', 'seller', 'admin'), (req, res) => {
  const cartItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const paymentMethod = String(req.body?.paymentMethod || 'Cash on Delivery');
  const shippingAddress = String(req.body?.shippingAddress || '').trim();
  const buyerPhoneRaw = String(req.body?.buyerPhone || req.body?.phone || '').trim();
  const buyerPhone = normalizePhoneDigits(buyerPhoneRaw);
  const buyerEmail = String(req.body?.buyerEmail || req.user!.email).trim().toLowerCase();
  if (!cartItems.length) return res.status(400).json({ error: 'Your cart is empty.' });
  if (!shippingAddress) return res.status(400).json({ error: 'Please enter a delivery address.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) return res.status(400).json({ error: 'Please enter a valid email address for your confirmation receipt.' });
  if (buyerPhone.length < 10 || buyerPhone.length > 15) return res.status(400).json({ error: 'Please enter a valid WhatsApp phone number (e.g. 0300 1234567).' });

  try {
    const result = sqlite.transaction(() => {
      const now = new Date().toISOString();
      let total = 0;
      const lines: Array<{ bookId: number; title: string; price: number; qty: number; sellerId: number }> = [];
      for (const raw of cartItems) {
        const bookId = Number(raw.bookId);
        const qty = Math.max(1, Number(raw.qty) || 1);
        const book = db.select().from(books).where(eq(books.id, bookId)).get();
        if (!book) throw new Error(`A book in your cart is no longer available.`);
        if (book.stock < qty) throw new Error(`Only ${book.stock} copie(s) of “${book.title}” remain in stock.`);
        lines.push({ bookId: book.id, title: book.title, price: book.price, qty, sellerId: book.sellerId });
        total += book.price * qty;
        db.update(books).set({ stock: book.stock - qty }).where(eq(books.id, book.id)).run();
      }
      const [order] = db.insert(orders).values({
        orderNumber: orderNumber(),
        buyerId: req.user!.id, buyerName: req.user!.name, buyerEmail,
        totalAmount: Math.round(total * 100) / 100,
        paymentMethod, status: 'Pending', shippingAddress,
        buyerPhone: buyerPhoneRaw, expectedDeliveryDate: '', trackingNote: '',
        buyerConfirmedReceived: 0, receivedAt: '',
        createdAt: now, updatedAt: now,
      }).returning().all();
      // Remember the buyer's WhatsApp number on their profile for next time.
      db.update(users).set({ phone: buyerPhoneRaw }).where(eq(users.id, req.user!.id)).run();
      for (const l of lines) {
        db.insert(orderItems).values({ orderId: order.id, ...l }).run();
      }
      return order;
    })();

    touchActivity(req.user!, { lastAction: `Placed order ${result.orderNumber}` });
    const titles = result ? db.select().from(orderItems).where(eq(orderItems.orderId, result.id)).all().map((i) => i.title) : [];
    notifyBuyerOrder(result.buyerId, result.id, result.orderNumber,
      'Order placed successfully',
      `Order ${result.orderNumber} for “${titles.join(', ')}” (PKR ${result.totalAmount}) is placed. The seller will confirm it shortly.`);
    for (const sid of sellerIdsOf(result.id)) {
      notifyUser(sid, 'New order received', `${req.user!.name} placed order ${result.orderNumber} (PKR ${result.totalAmount}). Please confirm it.`, 'in-app', result.id);
    }
    res.status(201).json({ order: withItems(result) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Checkout failed. Please try again.' });
  }
});

router.get('/my', requireAuth, (req, res) => {
  const rows = db.select().from(orders).where(eq(orders.buyerId, req.user!.id)).orderBy(desc(orders.id)).all();
  res.json({ orders: rows.map(withItems) });
});

// Seller incoming orders (items they sold) + earnings summary.
router.get('/seller', requireAuth, requireRole('seller', 'admin'), (req, res) => {
  const myItems = req.user!.role === 'admin'
    ? db.select().from(orderItems).all()
    : db.select().from(orderItems).where(eq(orderItems.sellerId, req.user!.id)).all();
  const orderIds = [...new Set(myItems.map((i) => i.orderId))];
  const list = orderIds
    .map((id) => db.select().from(orders).where(eq(orders.id, id)).get())
    .filter(Boolean)
    .map((o) => withItems(o!))
    .sort((a, b) => b.id - a.id);

  const gross = myItems.reduce((s, i) => s + i.price * i.qty, 0);
  // Platform fee 10% on non-cancelled items.
  const cancelledIds = new Set(list.filter((o) => o.status === 'Cancelled').map((o) => o.id));
  const netBase = myItems.filter((i) => !cancelledIds.has(i.orderId)).reduce((s, i) => s + i.price * i.qty, 0);
  res.json({
    orders: list,
    earnings: {
      grossSales: Math.round(gross * 100) / 100,
      netEarnings: Math.round(netBase * 0.9 * 100) / 100,
      platformFee: Math.round(netBase * 0.1 * 100) / 100,
      unitsSold: myItems.filter((i) => !cancelledIds.has(i.orderId)).reduce((s, i) => s + i.qty, 0),
    },
  });
});

router.get('/', requireAuth, requireRole('admin'), (_req, res) => {
  const rows = db.select().from(orders).orderBy(desc(orders.id)).all();
  res.json({ orders: rows.map(withItems) });
});

router.put('/:id/status', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const items = db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
  const isSellerOfOrder = items.some((i) => i.sellerId === req.user!.id);
  if (req.user!.role === 'buyer') return res.status(403).json({ error: 'Only the seller or admin can update an order status.' });
  if (req.user!.role === 'seller' && !isSellerOfOrder) return res.status(403).json({ error: 'This order does not contain any of your books.' });

  const hasStatus = req.body?.status !== undefined && String(req.body.status).trim() !== '';
  const status = hasStatus ? String(req.body.status) : order.status;
  if (hasStatus && !(STATUSES as readonly string[]).includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const rawDate = String(req.body?.expectedDeliveryDate ?? '').trim();
  const hasDate = rawDate !== '';
  if (hasDate && !isValidDateStr(rawDate)) {
    return res.status(400).json({ error: 'Expected delivery date must look like 2026-01-15.' });
  }
  const trackingNote = req.body?.trackingNote !== undefined ? String(req.body.trackingNote).trim().slice(0, 500) : order.trackingNote;
  const expectedDeliveryDate = hasDate ? rawDate : order.expectedDeliveryDate;

  if (!hasStatus && !hasDate && req.body?.trackingNote === undefined) {
    return res.status(400).json({ error: 'Nothing to update — send a status, delivery date, or tracking note.' });
  }

  const now = new Date().toISOString();
  const statusChanged = status !== order.status;
  const dateChanged = hasDate && expectedDeliveryDate !== order.expectedDeliveryDate;

  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    sqlite.transaction(() => {
      for (const item of items) {
        const book = db.select().from(books).where(eq(books.id, item.bookId)).get();
        if (book) db.update(books).set({ stock: book.stock + item.qty }).where(eq(books.id, book.id)).run();
      }
      db.update(orders).set({ status, expectedDeliveryDate, trackingNote, updatedAt: now }).where(eq(orders.id, id)).run();
    })();
  } else {
    db.update(orders).set({
      status: status as typeof STATUSES[number], expectedDeliveryDate, trackingNote, updatedAt: now,
    }).where(eq(orders.id, id)).run();
  }

  // Buyer notifications: status changes, confirmed, delivery date, delivered.
  const titles = items.map((i) => i.title).join(', ');
  if (statusChanged) {
    const niceDate = expectedDeliveryDate ? ` Expected delivery: ${expectedDeliveryDate}.` : '';
    const verb: Record<string, string> = {
      Confirmed: 'confirmed by the seller',
      Shipped: 'shipped',
      'Out for Delivery': 'out for delivery',
      Delivered: 'delivered',
      Cancelled: 'cancelled',
      Pending: 'back to Pending',
    };
    notifyBuyerOrder(order.buyerId, order.id, order.orderNumber,
      `Order ${status}`,
      `Your order ${order.orderNumber} (“${titles}”, PKR ${order.totalAmount}) has been ${verb[status] || status}.${niceDate}${trackingNote ? ` Note: ${trackingNote}` : ''}`);
  } else if (dateChanged) {
    notifyBuyerOrder(order.buyerId, order.id, order.orderNumber,
      'Expected delivery date set',
      `Expected delivery for order ${order.orderNumber} is now ${expectedDeliveryDate}.${trackingNote ? ` Note: ${trackingNote}` : ''}`);
  }

  touchActivity(req.user!, { lastAction: `Order ${order.orderNumber} → ${status}${expectedDeliveryDate ? ` (ETA ${expectedDeliveryDate})` : ''}` });
  const updated = db.select().from(orders).where(eq(orders.id, id)).orderBy(asc(orders.id)).get()!;
  res.json({ order: withItems(updated) });
});

// Buyer confirms parcel received (only once Shipped / Out for Delivery / Delivered).
router.post('/:id/confirm-received', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (req.user!.role !== 'buyer' || order.buyerId !== req.user!.id) {
    return res.status(403).json({ error: 'Only the buyer who placed this order can confirm receipt.' });
  }
  if (!['Shipped', 'Out for Delivery', 'Delivered'].includes(order.status)) {
    return res.status(400).json({ error: 'You can confirm receipt once your order has shipped.' });
  }
  const now = new Date().toISOString();
  db.update(orders).set({ buyerConfirmedReceived: 1, receivedAt: now, updatedAt: now }).where(eq(orders.id, id)).run();

  for (const sid of sellerIdsOf(id)) {
    notifyUser(sid, 'Buyer confirmed receipt', `${order.buyerName} confirmed receipt of order ${order.orderNumber}.`, 'in-app', id);
  }
  const admins = db.select().from(users).where(eq(users.role, 'admin')).all();
  for (const a of admins) {
    notifyUser(a.id, 'Buyer confirmed receipt', `${order.buyerName} confirmed receipt of order ${order.orderNumber}.`, 'in-app', id);
  }
  touchActivity(req.user!, { lastAction: `Confirmed receipt of order ${order.orderNumber}` });
  const updated = db.select().from(orders).where(eq(orders.id, id)).get()!;
  res.json({ order: withItems(updated), ok: true });
});

export default router;
