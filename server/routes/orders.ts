import { Router } from 'express';
import { asc, desc, eq } from 'drizzle-orm';
import { db, sqlite } from '../db/db';
import { books, orderItems, orders } from '../db/schema';
import { requireAuth, requireRole, touchActivity } from '../middleware/auth';

const router = Router();
const STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;

function orderNumber() {
  return `SB-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
}

function withItems(order: typeof orders.$inferSelect) {
  const items = db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).all();
  return { ...order, items };
}

// Buyer creates a real order; stock is deducted transactionally.
router.post('/', requireAuth, requireRole('buyer', 'seller', 'admin'), (req, res) => {
  const cartItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const paymentMethod = String(req.body?.paymentMethod || 'Cash on Delivery');
  const shippingAddress = String(req.body?.shippingAddress || '').trim();
  if (!cartItems.length) return res.status(400).json({ error: 'Your cart is empty.' });
  if (!shippingAddress) return res.status(400).json({ error: 'Please enter a delivery address.' });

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
        buyerId: req.user!.id, buyerName: req.user!.name, buyerEmail: req.user!.email,
        totalAmount: Math.round(total * 100) / 100,
        paymentMethod, status: 'Pending', shippingAddress,
        createdAt: now, updatedAt: now,
      }).returning().all();
      for (const l of lines) {
        db.insert(orderItems).values({ orderId: order.id, ...l }).run();
      }
      return order;
    })();

    touchActivity(req.user!, { lastAction: `Placed order ${result.orderNumber}` });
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
  const status = String(req.body?.status || '');
  if (!(STATUSES as readonly string[]).includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const items = db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
  const isSellerOfOrder = items.some((i) => i.sellerId === req.user!.id);

  if (req.user!.role === 'buyer') return res.status(403).json({ error: 'Only the seller or admin can update an order status.' });
  if (req.user!.role === 'seller' && !isSellerOfOrder) return res.status(403).json({ error: 'This order does not contain any of your books.' });

  // Restock on cancellation (once).
  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    sqlite.transaction(() => {
      for (const item of items) {
        const book = db.select().from(books).where(eq(books.id, item.bookId)).get();
        if (book) db.update(books).set({ stock: book.stock + item.qty }).where(eq(books.id, book.id)).run();
      }
      db.update(orders).set({ status, updatedAt: new Date().toISOString() }).where(eq(orders.id, id)).run();
    })();
  } else {
    db.update(orders).set({ status: status as typeof STATUSES[number], updatedAt: new Date().toISOString() }).where(eq(orders.id, id)).run();
  }
  touchActivity(req.user!, { lastAction: `Order ${order.orderNumber} → ${status}` });
  const updated = db.select().from(orders).where(eq(orders.id, id)).orderBy(asc(orders.id)).get()!;
  res.json({ order: withItems(updated) });
});

export default router;
