import { Router } from 'express';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/db';
import { books, chatConversations, chatMessages, users } from '../db/schema';
import { requireAuth, touchActivity, type AuthUser } from '../middleware/auth';
import { notifyUser } from './notifications';

const router = Router();

type ConvRow = typeof chatConversations.$inferSelect;

function unreadFor(convId: number, userId: number): number {
  return db.select().from(chatMessages).all().filter(
    (m) => m.conversationId === convId && m.receiverId === userId && m.isRead === 0,
  ).length;
}

function withUnread(conv: ConvRow, viewerId: number) {
  return {
    ...conv,
    unreadCount: unreadFor(conv.id, viewerId),
    isAdminSupport: conv.staffRole === 'admin',
  };
}

function findOrCreateConversation(buyer: AuthUser, staffId: number, bookId = 0): ConvRow {
  const all = db.select().from(chatConversations).all();
  const existing = all.find(
    (c) => c.buyerId === buyer.id && c.staffId === staffId && c.bookId === (bookId || 0),
  );
  if (existing) return existing;

  const staff = db.select().from(users).where(eq(users.id, staffId)).get();
  if (!staff) throw new Error('That recipient no longer exists.');

  let bookTitle = '';
  if (bookId) {
    const b = db.select().from(books).where(eq(books.id, bookId)).get();
    if (b) bookTitle = b.title;
  }
  const now = new Date().toISOString();
  const [row] = db.insert(chatConversations).values({
    buyerId: buyer.id, buyerName: buyer.name, buyerEmail: buyer.email,
    staffId: staff.id, staffName: staff.name, staffEmail: staff.email, staffRole: staff.role,
    bookId: bookId || 0, bookTitle,
    lastMessage: '', lastMessageAt: '',
    createdAt: now, updatedAt: now,
  }).returning().all();
  return row;
}

function assertParticipant(conv: ConvRow, user: AuthUser): boolean {
  return user.role === 'admin' || conv.buyerId === user.id || conv.staffId === user.id;
}

// Recipients a buyer can message: System Admin + every seller.
router.get('/recipients', requireAuth, (req, res) => {
  const all = db.select().from(users).all()
    .filter((u) => u.status === 'active' && u.id !== req.user!.id && (u.role === 'admin' || u.role === 'seller'))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1))
    .map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
  res.json({ recipients: all });
});

// Conversations visible to the signed-in user (admin sees all).
router.get('/conversations', requireAuth, (req, res) => {
  let rows: ConvRow[] = db.select().from(chatConversations).orderBy(desc(chatConversations.updatedAt)).all();
  if (req.user!.role === 'buyer') rows = rows.filter((c) => c.buyerId === req.user!.id);
  if (req.user!.role === 'seller') rows = rows.filter((c) => c.staffId === req.user!.id);
  res.json({ conversations: rows.map((c) => withUnread(c, req.user!.id)) });
});

// Open / create a conversation (buyer -> staff), optionally tied to a book.
router.post('/conversations', requireAuth, (req, res) => {
  if (req.user!.role !== 'buyer') return res.status(403).json({ error: 'Only buyers can start new chats. Sellers and Admins reply from their inboxes.' });
  const staffId = Number(req.body?.staffId);
  const bookId = Number(req.body?.bookId || 0);
  if (!staffId) return res.status(400).json({ error: 'Please choose who you want to message.' });
  try {
    const conv = findOrCreateConversation(req.user!, staffId, bookId);
    res.status(201).json({ conversation: withUnread(conv, req.user!.id) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Could not open that conversation.' });
  }
});

// Messages in a conversation; reading marks incoming messages as read.
router.get('/messages/:conversationId', requireAuth, (req, res) => {
  const convId = Number(req.params.conversationId);
  const conv = db.select().from(chatConversations).where(eq(chatConversations.id, convId)).get();
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  if (!assertParticipant(conv, req.user!)) return res.status(403).json({ error: 'You are not part of this conversation.' });

  const messages = db.select().from(chatMessages)
    .where(eq(chatMessages.conversationId, convId))
    .orderBy(asc(chatMessages.id)).all();

  // Mark messages addressed to me as read.
  const mine = messages.filter((m) => m.receiverId === req.user!.id && m.isRead === 0);
  for (const m of mine) {
    db.update(chatMessages).set({ isRead: 1 }).where(eq(chatMessages.id, m.id)).run();
  }

  res.json({
    conversation: withUnread(conv, req.user!.id),
    messages: messages.map((m) => ({ ...m, isRead: m.isRead === 1 || m.receiverId === req.user!.id })),
  });
});

// Send a message. Body: { conversationId?, receiverId?, bookId?, message }
router.post('/send', requireAuth, (req, res) => {
  const message = String(req.body?.message || '').trim();
  if (message.length < 1) return res.status(400).json({ error: 'Please type a message first.' });
  if (message.length > 2000) return res.status(400).json({ error: 'Messages are limited to 2000 characters.' });

  let conv: ConvRow | undefined;
  const conversationId = Number(req.body?.conversationId || 0);
  if (conversationId) {
    conv = db.select().from(chatConversations).where(eq(chatConversations.id, conversationId)).get();
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    if (!assertParticipant(conv, req.user!)) return res.status(403).json({ error: 'You are not part of this conversation.' });
  } else {
    if (req.user!.role !== 'buyer') return res.status(400).json({ error: 'Please open a conversation from your inbox first.' });
    const receiverId = Number(req.body?.receiverId);
    if (!receiverId) return res.status(400).json({ error: 'Please choose who you want to message.' });
    try {
      conv = findOrCreateConversation(req.user!, receiverId, Number(req.body?.bookId || 0));
    } catch (e) {
      return res.status(400).json({ error: e instanceof Error ? e.message : 'Could not start that chat.' });
    }
  }

  // Figure out the other party.
  let receiverId: number;
  let receiverRole: string;
  if (req.user!.role === 'buyer') {
    receiverId = conv.staffId; receiverRole = conv.staffRole;
  } else if (req.user!.role === 'seller') {
    receiverId = conv.buyerId; receiverRole = 'buyer';
  } else {
    // Admin support desk: reply to the buyer (also works when monitoring seller chats).
    receiverId = conv.buyerId; receiverRole = 'buyer';
  }

  const now = new Date().toISOString();
  const [row] = db.insert(chatMessages).values({
    conversationId: conv.id,
    senderId: req.user!.id, senderName: req.user!.name, senderRole: req.user!.role,
    receiverId, receiverRole,
    message, isRead: 0, createdAt: now,
  }).returning().all();

  db.update(chatConversations).set({ lastMessage: message, lastMessageAt: now, updatedAt: now })
    .where(eq(chatConversations.id, conv.id)).run();

  // In-app chat notification for the receiver (channel 'chat' — keeps the order bell clean).
  if (receiverId !== req.user!.id) {
    const otherName = req.user!.role === 'buyer' ? conv.staffName : conv.buyerName;
    void otherName;
    notifyUser(receiverId, `New chat message from ${req.user!.name}`, message.slice(0, 120), 'chat', 0);
  }

  touchActivity(req.user!, { lastAction: `Sent a chat message to ${receiverRole}` });
  const updated = db.select().from(chatConversations).where(eq(chatConversations.id, conv.id)).get()!;
  res.status(201).json({ messageRow: { ...row, isRead: false }, conversation: withUnread(updated, req.user!.id) });
});

export default router;
