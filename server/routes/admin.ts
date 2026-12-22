import { Router } from 'express';
import { desc, eq, gte } from 'drizzle-orm';
import { db } from '../db/db';
import { books, chatConversations, chatMessages, exchanges, notifications, orderItems, orders, userActivity, users } from '../db/schema';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRole('admin'));

function csvEscape(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  return [headers.join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
}

router.get('/stats', (_req, res) => {
  const allUsers = db.select().from(users).all();
  const allBooks = db.select().from(books).all();
  const allOrders = db.select().from(orders).all();
  const allItems = db.select().from(orderItems).all();
  const cancelled = new Set(allOrders.filter((o) => o.status === 'Cancelled').map((o) => o.id));
  const validItems = allItems.filter((i) => !cancelled.has(i.orderId));
  const gross = validItems.reduce((s, i) => s + i.price * i.qty, 0);

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const activeReaders = db.select().from(userActivity).where(gte(userActivity.updatedAt, dayAgo)).all().length;

  // Category analytics from valid order items.
  const bookById = new Map(allBooks.map((b) => [b.id, b]));
  const byCategory = new Map<string, { units: number; revenue: number }>();
  for (const it of validItems) {
    const cat = bookById.get(it.bookId)?.category || 'Unknown';
    const cur = byCategory.get(cat) || { units: 0, revenue: 0 };
    cur.units += it.qty;
    cur.revenue += it.price * it.qty;
    byCategory.set(cat, cur);
  }

  res.json({
    stats: {
      totalUsers: allUsers.length,
      activeUsers: allUsers.filter((u) => u.status === 'active').length,
      totalSellers: allUsers.filter((u) => u.role === 'seller').length,
      totalBuyers: allUsers.filter((u) => u.role === 'buyer').length,
      activeReaders,
      catalogBooks: allBooks.length,
      totalOrders: allOrders.length,
      grossSales: Math.round(gross * 100) / 100,
      platformRevenue: Math.round(gross * 0.1 * 100) / 100,
      totalExchanges: db.select().from(exchanges).all().length,
      totalChats: db.select().from(chatConversations).all().length,
      totalMessages: db.select().from(chatMessages).all().length,
    },
    categorySales: [...byCategory.entries()].map(([category, v]) => ({ category, ...v })),
  });
});

// Live monitor feed — polled every 5s by the Admin dashboard.
router.get('/activity', (_req, res) => {
  const allUsers = db.select().from(users).orderBy(desc(users.id)).all();
  const acts = db.select().from(userActivity).all();
  const actByUser = new Map(acts.map((a) => [a.userId, a]));
  const rows = allUsers.map((u) => {
    const a = actByUser.get(u.id);
    return {
      userId: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      createdAt: u.createdAt,
      currentBookTitle: a?.currentBookTitle ?? '—',
      currentPage: a?.currentPage ?? 0,
      totalPages: a?.totalPages ?? 0,
      lastViewedCatalog: a?.lastViewedCatalog ?? 'All Books',
      lastAction: a?.lastAction ?? 'Registered',
      updatedAt: a?.updatedAt ?? u.createdAt,
    };
  });
  res.json({ activity: rows });
});

router.put('/users/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  if (status !== 'active' && status !== 'suspended') return res.status(400).json({ error: 'Status must be active or suspended.' });
  const target = db.select().from(users).where(eq(users.id, id)).get();
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.role === 'admin') return res.status(400).json({ error: 'The system administrator account cannot be suspended.' });
  db.update(users).set({ status }).where(eq(users.id, id)).run();
  res.json({ ok: true, status });
});

router.get('/export/:type', (req, res) => {
  const type = req.params.type;
  let filename = 'smartbook-export.csv';
  let csv = '';

  if (type === 'users') {
    filename = 'smartbook-users.csv';
    const rows = db.select().from(users).all();
    csv = toCsv(['ID', 'Name', 'Email', 'Role', 'Status', 'Daily Goal (pages)', 'Created At'],
      rows.map((u) => [u.id, u.name, u.email, u.role, u.status, u.dailyGoalPages, u.createdAt]));
  } else if (type === 'orders') {
    filename = 'smartbook-orders.csv';
    const rows = db.select().from(orders).orderBy(desc(orders.id)).all();
    csv = toCsv(['Order Number', 'Buyer', 'Buyer Email', 'Buyer Phone/WhatsApp', 'Total (PKR)', 'Payment', 'Status', 'Expected Delivery', 'Tracking Note', 'Buyer Confirmed Receipt', 'Received At', 'Address', 'Created At'],
      rows.map((o) => [o.orderNumber, o.buyerName, o.buyerEmail, o.buyerPhone, o.totalAmount, o.paymentMethod, o.status, o.expectedDeliveryDate, o.trackingNote, o.buyerConfirmedReceived ? 'Received' : 'Pending Receipt', o.receivedAt, o.shippingAddress, o.createdAt]));
  } else if (type === 'books') {
    filename = 'smartbook-books.csv';
    const rows = db.select().from(books).all();
    csv = toCsv(['ID', 'Title', 'Author', 'ISBN', 'Category', 'Condition', 'Price (PKR)', 'Stock', 'Seller'],
      rows.map((b) => [b.id, b.title, b.author, b.isbn, b.category, b.condition, b.price, b.stock, b.sellerName]));
  } else if (type === 'activity') {
    filename = 'smartbook-activity.csv';
    const rows = db.select().from(userActivity).all();
    csv = toCsv(['User', 'Email', 'Role', 'Current Book', 'Page', 'Total Pages', 'Progress %', 'Last Viewed Catalog', 'Last Action', 'Updated At'],
      rows.map((a) => [a.userName, a.userEmail, a.role, a.currentBookTitle, a.currentPage, a.totalPages,
        a.totalPages ? Math.round((a.currentPage / a.totalPages) * 100) : 0, a.lastViewedCatalog, a.lastAction, a.updatedAt]));
  } else if (type === 'exchanges') {
    filename = 'smartbook-exchanges.csv';
    const rows = db.select().from(exchanges).orderBy(desc(exchanges.id)).all();
    csv = toCsv(['ID', 'Owner', 'Requester', 'Offered Book', 'Requested Book', 'Status', 'Created At'],
      rows.map((e) => [e.id, e.ownerName, e.requesterName, e.offeredBook, e.requestedBookTitle, e.status, e.createdAt]));
  } else if (type === 'chats') {
    filename = 'smartbook-chats.csv';
    const convs = db.select().from(chatConversations).all();
    const msgs = db.select().from(chatMessages).all();
    csv = toCsv(['Conversation ID', 'Buyer', 'Staff', 'Staff Role', 'Book', 'Sender', 'Sender Role', 'Receiver', 'Message', 'Read', 'Created At'],
      msgs.map((m) => {
        const c = convs.find((x) => x.id === m.conversationId);
        return [m.conversationId, c?.buyerName || '', c?.staffName || '', c?.staffRole || '', c?.bookTitle || '', m.senderName, m.senderRole, m.receiverId, m.message, m.isRead ? 'yes' : 'no', m.createdAt];
      }));
  } else if (type === 'notifications') {
    filename = 'smartbook-notifications.csv';
    const rows = db.select().from(notifications).all();
    const nameById = new Map(db.select().from(users).all().map((u) => [u.id, u.name]));
    csv = toCsv(['ID', 'User', 'Title', 'Message', 'Channel', 'Order ID', 'Read', 'Created At'],
      rows.map((n) => [n.id, nameById.get(n.userId) || n.userId, n.title, n.message, n.channel, n.orderId || '', n.isRead ? 'yes' : 'no', n.createdAt]));
  } else {
    return res.status(400).json({ error: 'Unknown export type.' });
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
});

export default router;
