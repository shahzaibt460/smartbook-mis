import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { users } from '../db/schema';
import { JWT_SECRET, publicUser } from './auth';

/** Populate req.user if a valid Bearer token is present; never rejects. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET) as unknown as { sub: number | string };
      const row = db.select().from(users).where(eq(users.id, Number(payload.sub))).get();
      if (row && row.status === 'active') req.user = publicUser(row);
    } catch {
      // Guest browsing — ignore invalid/expired token.
    }
  }
  next();
}
