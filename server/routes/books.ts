import { Router } from 'express';
import { and, asc, desc, eq, gte, lte, or, like } from 'drizzle-orm';
import { db } from '../db/db';
import { books, users } from '../db/schema';
import { requireAuth, requireRole, touchActivity } from '../middleware/auth';

const router = Router();

export interface Chapter { title: string; paragraphs: string[] }

export function parseChapters(json: string): Chapter[] {
  try {
    const arr = JSON.parse(json || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.map((c: { title?: string; paragraphs?: string[] }) => ({
      title: String(c.title || 'Chapter'),
      paragraphs: Array.isArray(c.paragraphs) ? c.paragraphs.map(String) : [],
    }));
  } catch {
    return [];
  }
}

export function countPages(chapters: Chapter[]): number {
  const chars = chapters.reduce((n, c) => n + c.paragraphs.reduce((m, p) => m + p.length, 0), 0);
  return Math.max(1, Math.ceil(chars / 450));
}

function withMeta(row: typeof books.$inferSelect) {
  const chapters = parseChapters(row.chaptersJson);
  const { chaptersJson, ...rest } = row;
  void chaptersJson;
  return { ...rest, chapters, totalPages: countPages(chapters) };
}

const coverPalette = ['#14532d', '#7c2d12', '#1e3a5f', '#5b21b6', '#713f12', '#0f766e', '#9a3412', '#164e63', '#134e4a', '#581c87'];

router.get('/', (req, res) => {
  const category = String(req.query.category || '');
  const q = String(req.query.q || '').trim();
  const condition = String(req.query.condition || '');
  const sort = String(req.query.sort || 'featured');
  const maxPrice = Number(req.query.maxPrice || 0);
  const onlyInStock = String(req.query.inStock || '') === '1';

  const conds = [];
  if (category && category !== 'All') conds.push(eq(books.category, category));
  if (condition && condition !== 'All') conds.push(eq(books.condition, condition as 'New' | 'Like New' | 'Good' | 'Fair'));
  if (q) {
    const likeQ = `%${q}%`;
    conds.push(or(like(books.title, likeQ), like(books.author, likeQ), like(books.isbn, likeQ))!);
  }
  if (maxPrice > 0) conds.push(lte(books.price, maxPrice));
  if (onlyInStock) conds.push(gte(books.stock, 1));

  let query = db.select().from(books);
  if (conds.length) query = query.where(and(...conds)) as typeof query;
  if (sort === 'price-asc') query = query.orderBy(asc(books.price)) as typeof query;
  else if (sort === 'price-desc') query = query.orderBy(desc(books.price)) as typeof query;
  else if (sort === 'rating') query = query.orderBy(desc(books.rating)) as typeof query;
  else if (sort === 'title') query = query.orderBy(asc(books.title)) as typeof query;
  else if (sort === 'newest') query = query.orderBy(desc(books.id)) as typeof query;
  else query = query.orderBy(desc(books.rating)) as typeof query;

  const rows = query.all();
  res.json({ books: rows.map(withMeta) });
});

router.get('/categories', (_req, res) => {
  const rows = db.select().from(books).all();
  const counts = new Map<string, number>();
  rows.forEach((b) => counts.set(b.category, (counts.get(b.category) || 0) + 1));
  res.json({
    categories: [...counts.entries()].map(([name, count]) => ({ name, count })),
  });
});

// NOTE: specific routes before /:id
router.get('/mine/list', requireAuth, requireRole('seller', 'admin'), (req, res) => {
  const rows = req.user!.role === 'admin'
    ? db.select().from(books).where(eq(books.sellerId, req.user!.id)).all()
    : db.select().from(books).where(eq(books.sellerId, req.user!.id)).all();
  res.json({ books: rows.map(withMeta) });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.select().from(books).where(eq(books.id, id)).get();
  if (!row) return res.status(404).json({ error: 'Book not found.' });
  const chapters = parseChapters(row.chaptersJson);
  if (req.user) {
    touchActivity(req.user, {
      currentBookTitle: row.title,
      currentPage: 0,
      totalPages: countPages(chapters),
      lastViewedCatalog: row.category,
      lastAction: `Viewed “${row.title}”`,
    });
  }
  return res.json({ book: withMeta(row) });
});

function readBookInput(body: Record<string, unknown>, userId: number, sellerName: string, isUpdate = false) {
  const title = String(body.title || '').trim();
  const author = String(body.author || '').trim();
  const category = String(body.category || 'Literature').trim();
  const price = Number(body.price) || 0;
  const stock = Math.max(0, Number(body.stock) || 0);
  if (!isUpdate) {
    if (title.length < 2) throw new Error('Please enter a book title.');
    if (author.length < 2) throw new Error('Please enter the author name.');
    if (price <= 0) throw new Error('Please enter a price greater than zero.');
  }
  let chapters: Chapter[] | undefined;
  if (Array.isArray(body.chapters) && body.chapters.length) {
    chapters = (body.chapters as Array<{ title?: string; paragraphs?: string[] }>).map((c, i) => ({
      title: String(c.title || `Chapter ${i + 1}`),
      paragraphs: Array.isArray(c.paragraphs) && c.paragraphs.length
        ? c.paragraphs.map(String)
        : ['Chapter content coming soon. This listing was published without full digital text, but the printed book is available from the seller.'],
    }));
  }
  return {
    sellerId: userId,
    sellerName,
    title,
    author,
    isbn: String(body.isbn || '').trim(),
    category,
    condition: (['New', 'Like New', 'Good', 'Fair'].includes(String(body.condition)) ? String(body.condition) : 'New') as 'New' | 'Like New' | 'Good' | 'Fair',
    price,
    originalPrice: Number(body.originalPrice) || Math.round(price * 1.35),
    stock,
    coverUrl: String(body.coverUrl || ''),
    coverColor: String(body.coverColor || coverPalette[Math.floor(Math.random() * coverPalette.length)]),
    description: String(body.description || '').trim(),
    rating: Number(body.rating) || 4.5,
    ...(chapters ? { chaptersJson: JSON.stringify(chapters) } : {}),
  };
}

router.post('/', requireAuth, requireRole('seller', 'admin'), (req, res) => {
  try {
    const data = readBookInput(req.body || {}, req.user!.id, req.user!.name);
    if (!data.chaptersJson) {
      data.chaptersJson = JSON.stringify([{
        title: 'Chapter 1 — Getting Started',
        paragraphs: [
          `${data.title} by ${data.author}. This digital edition was published through SmartBook by ${data.sellerName}. Open the Digital Library from your dashboard to read chapter by chapter, bookmark passages, and track your daily reading goal.`,
          'You can continue reading while your printed copy is on its way. Use the page controls to turn pages, add a bookmark wherever you pause, and your progress will be saved automatically — including in the live activity feed your librarian can see.',
        ],
      }]);
    }
    const [row] = db.insert(books).values({ ...data, createdAt: new Date().toISOString() }).returning().all();
    touchActivity(req.user!, { lastAction: `Listed “${row.title}” for sale`, lastViewedCatalog: row.category });
    res.status(201).json({ book: withMeta(row) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Could not publish this book.' });
  }
});

router.put('/:id', requireAuth, requireRole('seller', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.select().from(books).where(eq(books.id, id)).get();
  if (!existing) return res.status(404).json({ error: 'Book not found.' });
  if (req.user!.role !== 'admin' && existing.sellerId !== req.user!.id) {
    return res.status(403).json({ error: 'You can only edit your own listings.' });
  }
  try {
    const patch = readBookInput(req.body || {}, existing.sellerId, existing.sellerName, true);
    const { sellerId, sellerName, ...rest } = patch;
    void sellerId; void sellerName;
    const updates: Partial<typeof books.$inferInsert> = {};
    if (rest.title) updates.title = rest.title;
    if (rest.author) updates.author = rest.author;
    if (rest.isbn) updates.isbn = rest.isbn;
    if (rest.category) updates.category = rest.category;
    if (rest.condition) updates.condition = rest.condition;
    if (Number(req.body.price) > 0) updates.price = Number(req.body.price);
    if (req.body.originalPrice !== undefined) updates.originalPrice = Number(req.body.originalPrice) || 0;
    if (req.body.stock !== undefined) updates.stock = Math.max(0, Number(req.body.stock) || 0);
    if (req.body.coverColor) updates.coverColor = String(req.body.coverColor);
    if (req.body.coverUrl !== undefined) updates.coverUrl = String(req.body.coverUrl || '');
    if (rest.description) updates.description = rest.description;
    if (rest.chaptersJson) updates.chaptersJson = rest.chaptersJson;
    db.update(books).set(updates).where(eq(books.id, id)).run();
    const row = db.select().from(books).where(eq(books.id, id)).get()!;
    res.json({ book: withMeta(row) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Could not update this book.' });
  }
});

router.delete('/:id', requireAuth, requireRole('seller', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.select().from(books).where(eq(books.id, id)).get();
  if (!existing) return res.status(404).json({ error: 'Book not found.' });
  if (req.user!.role !== 'admin' && existing.sellerId !== req.user!.id) {
    return res.status(403).json({ error: 'You can only delete your own listings.' });
  }
  db.delete(books).where(eq(books.id, id)).run();
  res.json({ ok: true });
});

export function sellerNameById(id: number): string {
  const u = db.select().from(users).where(eq(users.id, id)).get();
  return u ? u.name : 'SmartBook Seller';
}

export default router;
