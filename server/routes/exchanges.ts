import { Router } from 'express';
import { desc, eq, or } from 'drizzle-orm';
import { db } from '../db/db';
import { books, exchanges } from '../db/schema';
import { requireAuth, requireRole, touchActivity } from '../middleware/auth';

const router = Router();
const STATUSES = ['Pending', 'Accepted', 'Rejected', 'Completed'] as const;

// All exchanges (admin) or the signed-in user's (owner or requester).
router.get('/my', requireAuth, (req, res) => {
  if (req.user!.role === 'admin') {
    return res.json({ exchanges: db.select().from(exchanges).orderBy(desc(exchanges.id)).all() });
  }
  const rows = db.select().from(exchanges)
    .where(or(eq(exchanges.ownerId, req.user!.id), eq(exchanges.requesterId, req.user!.id)))
    .orderBy(desc(exchanges.id)).all();
  return res.json({ exchanges: rows });
});

router.get('/', requireAuth, requireRole('admin'), (_req, res) => {
  res.json({ exchanges: db.select().from(exchanges).orderBy(desc(exchanges.id)).all() });
});

router.post('/', requireAuth, (req, res) => {
  const requestedBookId = Number(req.body?.requestedBookId);
  const offeredBook = String(req.body?.offeredBook || '').trim();
  const message = String(req.body?.message || '').trim();
  if (!requestedBookId) return res.status(400).json({ error: 'Please choose the book you want to receive.' });
  if (offeredBook.length < 2) return res.status(400).json({ error: 'Please tell the owner which book you are offering in return.' });

  const book = db.select().from(books).where(eq(books.id, requestedBookId)).get();
  if (!book) return res.status(404).json({ error: 'That book is no longer listed.' });
  if (book.sellerId === req.user!.id) return res.status(400).json({ error: 'This is your own listing — you cannot exchange with yourself.' });

  const now = new Date().toISOString();
  const [row] = db.insert(exchanges).values({
    ownerId: book.sellerId,
    ownerName: book.sellerName,
    ownerEmail: '',
    requesterId: req.user!.id,
    requesterName: req.user!.name,
    requesterEmail: req.user!.email,
    offeredBook,
    requestedBookId: book.id,
    requestedBookTitle: book.title,
    message,
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  }).returning().all();

  touchActivity(req.user!, { lastAction: `Requested exchange for “${book.title}”` });
  res.status(201).json({ exchange: row });
});

router.put('/:id/status', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  if (!(STATUSES as readonly string[]).includes(status)) return res.status(400).json({ error: 'Invalid exchange status.' });
  const row = db.select().from(exchanges).where(eq(exchanges.id, id)).get();
  if (!row) return res.status(404).json({ error: 'Exchange request not found.' });

  const isOwner = row.ownerId === req.user!.id;
  const isRequester = row.requesterId === req.user!.id;
  const isAdmin = req.user!.role === 'admin';
  if (!isOwner && !isRequester && !isAdmin) return res.status(403).json({ error: 'You are not part of this exchange.' });
  if (isRequester && !isOwner && !isAdmin && (status === 'Accepted' || status === 'Rejected')) {
    return res.status(403).json({ error: 'Only the book owner can accept or reject a request.' });
  }

  db.update(exchanges).set({ status: status as typeof STATUSES[number], updatedAt: new Date().toISOString() }).where(eq(exchanges.id, id)).run();
  touchActivity(req.user!, { lastAction: `Exchange for “${row.requestedBookTitle}” → ${status}` });
  const updated = db.select().from(exchanges).where(eq(exchanges.id, id)).get();
  res.json({ exchange: updated });
});

export default router;
