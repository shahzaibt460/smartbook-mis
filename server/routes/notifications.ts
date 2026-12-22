import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/db';
import { notifications } from '../db/schema';
import { requireAuth } from '../middleware/auth';

const router = Router();

export type NotifyChannel = 'in-app' | 'email' | 'whatsapp' | 'chat';

/** Insert a notification row (used by orders + chat flows). */
export function notifyUser(userId: number, title: string, message: string, channel: NotifyChannel = 'in-app', orderId = 0) {
  if (!userId) return;
  db.insert(notifications).values({
    userId, title, message, channel, orderId,
    isRead: 0, createdAt: new Date().toISOString(),
  }).run();
}

/**
 * Multi-channel buyer order notifications: a real in-app bell record plus
 * logged email/WhatsApp confirmations (the UI renders these as the
 * simulated Email card and the 1-click wa.me action).
 */
export function notifyBuyerOrder(
  buyerId: number,
  orderId: number,
  orderNumber: string,
  title: string,
  message: string,
) {
  notifyUser(buyerId, title, message, 'in-app', orderId);
  notifyUser(buyerId, `Email: ${title}`, `To be emailed re ${orderNumber} — ${message}`, 'email', orderId);
  notifyUser(buyerId, `WhatsApp: ${title}`, `WhatsApp confirmation available for ${orderNumber} — ${message}`, 'whatsapp', orderId);
}

// GET /api/notifications — latest for the signed-in user (all channels; UI filters).
router.get('/', requireAuth, (req, res) => {
  const rows = db.select().from(notifications)
    .where(eq(notifications.userId, req.user!.id))
    .orderBy(desc(notifications.id))
    .all()
    .slice(0, 50)
    .map((n) => ({ ...n, isRead: n.isRead === 1 }));
  res.json({ notifications: rows });
});

router.get('/unread-count', requireAuth, (req, res) => {
  const rows = db.select().from(notifications)
    .where(and(eq(notifications.userId, req.user!.id), eq(notifications.isRead, 0)))
    .all();
  const inApp = rows.filter((r) => r.channel === 'in-app').length;
  res.json({ unread: inApp, totalUnread: rows.length });
});

router.put('/read-all', requireAuth, (req, res) => {
  db.update(notifications).set({ isRead: 1 })
    .where(eq(notifications.userId, req.user!.id)).run();
  res.json({ ok: true });
});

router.put('/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.select().from(notifications).where(eq(notifications.id, id)).get();
  if (!row || row.userId !== req.user!.id) return res.status(404).json({ error: 'Notification not found.' });
  db.update(notifications).set({ isRead: 1 }).where(eq(notifications.id, id)).run();
  res.json({ ok: true });
});

export default router;
