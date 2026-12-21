import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/db';
import { bookmarks, books, orderItems, orders, readingProgress } from '../db/schema';
import { requireAuth, touchActivity } from '../middleware/auth';

const router = Router();

// ---- Live activity -------------------------------------------------------
router.post('/activity', requireAuth, (req, res) => {
  const b = req.body || {};
  touchActivity(req.user!, {
    currentBookTitle: b.currentBookTitle ? String(b.currentBookTitle) : undefined,
    currentPage: b.currentPage !== undefined ? Math.max(0, Number(b.currentPage) || 0) : undefined,
    totalPages: b.totalPages !== undefined ? Math.max(0, Number(b.totalPages) || 0) : undefined,
    lastViewedCatalog: b.lastViewedCatalog ? String(b.lastViewedCatalog) : undefined,
    lastAction: b.lastAction ? String(b.lastAction) : undefined,
  });
  res.json({ ok: true });
});

// ---- Reading progress ----------------------------------------------------
router.get('/progress/my', requireAuth, (req, res) => {
  const rows = db.select().from(readingProgress).where(eq(readingProgress.userId, req.user!.id)).all();
  res.json({ progress: rows });
});

router.post('/progress', requireAuth, (req, res) => {
  const bookId = Number(req.body?.bookId);
  const currentPage = Math.max(0, Number(req.body?.currentPage) || 0);
  const totalPages = Math.max(0, Number(req.body?.totalPages) || 0);
  const bookTitle = String(req.body?.bookTitle || '');
  if (!bookId) return res.status(400).json({ error: 'Missing book.' });

  const today = new Date().toISOString().slice(0, 10);
  const existing = db.select().from(readingProgress)
    .where(and(eq(readingProgress.userId, req.user!.id), eq(readingProgress.bookId, bookId))).get();
  const pagesReadToday = existing && existing.lastReadDate === today
    ? Math.max(existing.pagesReadToday, currentPage)
    : currentPage;

  if (existing) {
    db.update(readingProgress).set({
      currentPage, totalPages, pagesReadToday, lastReadDate: today, updatedAt: new Date().toISOString(),
    }).where(and(eq(readingProgress.userId, req.user!.id), eq(readingProgress.bookId, bookId))).run();
  } else {
    db.insert(readingProgress).values({
      userId: req.user!.id, bookId, bookTitle, currentPage, totalPages,
      pagesReadToday, lastReadDate: today, updatedAt: new Date().toISOString(),
    }).run();
  }
  res.json({ ok: true });
});

// ---- Bookmarks & notes ---------------------------------------------------
router.get('/bookmarks/my', requireAuth, (req, res) => {
  const rows = db.select().from(bookmarks).where(eq(bookmarks.userId, req.user!.id)).orderBy(desc(bookmarks.id)).all();
  res.json({ bookmarks: rows });
});

router.post('/bookmarks', requireAuth, (req, res) => {
  const bookId = Number(req.body?.bookId);
  const page = Math.max(0, Number(req.body?.page) || 0);
  if (!bookId) return res.status(400).json({ error: 'Missing book.' });
  const [row] = db.insert(bookmarks).values({
    userId: req.user!.id, bookId,
    bookTitle: String(req.body?.bookTitle || ''),
    page,
    chapterTitle: String(req.body?.chapterTitle || ''),
    note: String(req.body?.note || ''),
    createdAt: new Date().toISOString(),
  }).returning().all();
  touchActivity(req.user!, { lastAction: `Bookmarked page ${page + 1} of “${row.bookTitle}”` });
  res.status(201).json({ bookmark: row });
});

router.delete('/bookmarks/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.select().from(bookmarks).where(eq(bookmarks.id, id)).get();
  if (!row || row.userId !== req.user!.id) return res.status(404).json({ error: 'Bookmark not found.' });
  db.delete(bookmarks).where(eq(bookmarks.id, id)).run();
  res.json({ ok: true });
});

// ---- Recommendations -----------------------------------------------------
router.get('/recommendations', requireAuth, (req, res) => {
  const allBooks = db.select().from(books).all();
  const myOrders = db.select().from(orders).where(eq(orders.buyerId, req.user!.id)).all();
  const purchasedBookIds = new Set<number>();
  const boughtCategories = new Set<string>();

  for (const o of myOrders) {
    const items = db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).all();
    for (const it of items) {
      purchasedBookIds.add(it.bookId);
      const b = allBooks.find((x) => x.id === it.bookId);
      if (b) boughtCategories.add(b.category);
    }
  }

  const progress = db.select().from(readingProgress).where(eq(readingProgress.userId, req.user!.id)).all();
  const readingBookIds = new Set(progress.map((p) => p.bookId));
  const readingCategories = new Set(
    progress.map((p) => allBooks.find((b) => b.id === p.bookId)?.category).filter(Boolean) as string[],
  );

  const scored = allBooks
    .filter((b) => b.stock > 0)
    .map((b) => {
      let score = b.rating;
      if (boughtCategories.has(b.category)) score += 3;
      if (readingCategories.has(b.category)) score += 2.5;
      if (purchasedBookIds.has(b.id)) score -= 1.5;
      if (readingBookIds.has(b.id)) score -= 1;
      return { b, score };
    })
    .sort((a, b2) => b2.score - a.score)
    .slice(0, 6)
    .map(({ b }) => {
      const { chaptersJson, ...rest } = b;
      void chaptersJson;
      return { ...rest, chapters: [], totalPages: 0 };
    });

  res.json({ recommendations: scored, basedOn: [...new Set([...boughtCategories, ...readingCategories])] });
});

// ---- Purchased book ids (unlocks "Owned" badge in the library) -----------
router.get('/library/my', requireAuth, (req, res) => {
  const myOrders = db.select().from(orders).where(eq(orders.buyerId, req.user!.id)).all();
  const owned = new Set<number>();
  for (const o of myOrders) {
    if (o.status === 'Cancelled') continue;
    db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).all()
      .forEach((it) => owned.add(it.bookId));
  }
  res.json({ ownedBookIds: [...owned] });
});

export default router;
