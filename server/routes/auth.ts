import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { users } from '../db/schema';
import { publicUser, requireAuth, signToken, touchActivity } from '../middleware/auth';

const router = Router();

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/register', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const role = String(req.body?.role || 'buyer').toLowerCase();

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!validateEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address (e.g. you@gmail.com).' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    if (role !== 'buyer' && role !== 'seller') return res.status(400).json({ error: 'Please choose Buyer or Seller as your role.' });

    const existing = db.select().from(users).where(eq(users.email, email)).get();
    if (existing) return res.status(409).json({ error: 'An account with this email already exists. Please log in instead.' });

    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();
    const [row] = db.insert(users).values({
      name, email, passwordHash, role, status: 'active', dailyGoalPages: 20, createdAt: now,
    }).returning().all();

    const user = publicUser(row);
    touchActivity(user, { lastAction: 'Registered a new account', lastViewedCatalog: 'All Books' });
    return res.status(201).json({ user, token: signToken(user) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Could not create your account. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Please enter your email and password.' });

    const row = db.select().from(users).where(eq(users.email, email)).get();
    if (!row) return res.status(401).json({ error: 'No account found with this email. Please sign up first.' });
    const ok = await bcrypt.compare(password, row.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    if (row.status === 'suspended') return res.status(403).json({ error: 'This account has been suspended by the administrator.' });

    const user = publicUser(row);
    touchActivity(user, { lastAction: 'Logged in' });
    return res.json({ user, token: signToken(user) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.put('/goal', requireAuth, (req, res) => {
  const pages = Math.max(1, Math.min(500, Number(req.body?.dailyGoalPages) || 20));
  db.update(users).set({ dailyGoalPages: pages }).where(eq(users.id, req.user!.id)).run();
  touchActivity(req.user!, { lastAction: `Set daily reading goal to ${pages} pages` });
  res.json({ dailyGoalPages: pages });
});

export default router;
