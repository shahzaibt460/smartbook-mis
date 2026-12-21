import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { users, userActivity } from '../db/schema';

export const JWT_SECRET = process.env.JWT_SECRET || 'smartbook-dev-secret-change-in-production';

export interface AuthUser {
  id: number; name: string; email: string; role: 'buyer' | 'seller' | 'admin';
  status: 'active' | 'suspended'; dailyGoalPages: number; createdAt: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: AuthUser }
  }
}

export function publicUser(u: { id: number; name: string; email: string; role: string; status: string; dailyGoalPages: number; createdAt: string }): AuthUser {
  return {
    id: u.id, name: u.name, email: u.email,
    role: u.role as AuthUser['role'], status: u.status as AuthUser['status'],
    dailyGoalPages: u.dailyGoalPages, createdAt: u.createdAt,
  };
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Please log in to continue.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET) as unknown as { sub: number | string };
    const row = db.select().from(users).where(eq(users.id, Number(payload.sub))).get();
    if (!row) return res.status(401).json({ error: 'Account no longer exists.' });
    if (row.status === 'suspended') return res.status(403).json({ error: 'This account has been suspended by the administrator.' });
    req.user = publicUser(row);
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
}

export function requireRole(...roles: Array<AuthUser['role']>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    return next();
  };
}

/** Upsert the live-activity row shown in the Admin MIS monitor. */
export function touchActivity(
  user: AuthUser,
  patch: Partial<{
    currentBookTitle: string; currentPage: number; totalPages: number;
    lastViewedCatalog: string; lastAction: string;
  }>,
) {
  const now = new Date().toISOString();
  const existing = db.select().from(userActivity).where(eq(userActivity.userId, user.id)).get();
  if (!existing) {
    db.insert(userActivity).values({
      userId: user.id, userName: user.name, userEmail: user.email, role: user.role,
      currentBookTitle: patch.currentBookTitle ?? '—',
      currentPage: patch.currentPage ?? 0,
      totalPages: patch.totalPages ?? 0,
      lastViewedCatalog: patch.lastViewedCatalog ?? 'All Books',
      lastAction: patch.lastAction ?? 'Active',
      updatedAt: now,
    }).run();
    return;
  }
  db.update(userActivity).set({
    userName: user.name, userEmail: user.email, role: user.role,
    currentBookTitle: patch.currentBookTitle ?? existing.currentBookTitle,
    currentPage: patch.currentPage ?? existing.currentPage,
    totalPages: patch.totalPages ?? existing.totalPages,
    lastViewedCatalog: patch.lastViewedCatalog ?? existing.lastViewedCatalog,
    lastAction: patch.lastAction ?? existing.lastAction,
    updatedAt: now,
  }).where(eq(userActivity.userId, user.id)).run();
}
