import { integer, real, sqliteTable, text, primaryKey } from 'drizzle-orm/sqlite-core';

/** Users: buyers, sellers and the single seeded system admin. */
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['buyer', 'seller', 'admin'] }).notNull().default('buyer'),
  status: text('status', { enum: ['active', 'suspended'] }).notNull().default('active'),
  dailyGoalPages: integer('daily_goal_pages').notNull().default(20),
  phone: text('phone').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

/** Catalog books listed by a seller (or the SmartBook catalog/admin). */
export const books = sqliteTable('books', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sellerId: integer('seller_id').notNull(),
  sellerName: text('seller_name').notNull().default('SmartBook Catalog'),
  title: text('title').notNull(),
  author: text('author').notNull(),
  isbn: text('isbn').notNull().default(''),
  category: text('category').notNull(),
  condition: text('condition', { enum: ['New', 'Like New', 'Good', 'Fair'] }).notNull().default('New'),
  price: real('price').notNull(),
  originalPrice: real('original_price').notNull().default(0),
  stock: integer('stock').notNull().default(0),
  coverUrl: text('cover_url').notNull().default(''),
  coverColor: text('cover_color').notNull().default('#14532d'),
  description: text('description').notNull().default(''),
  rating: real('rating').notNull().default(4.5),
  chaptersJson: text('chapters_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
});

/** Orders placed by buyers at checkout. */
export const orders = sqliteTable('orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderNumber: text('order_number').notNull().unique(),
  buyerId: integer('buyer_id').notNull(),
  buyerName: text('buyer_name').notNull(),
  buyerEmail: text('buyer_email').notNull(),
  totalAmount: real('total_amount').notNull(),
  paymentMethod: text('payment_method').notNull().default('Cash on Delivery'),
  status: text('status', { enum: ['Pending', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'] })
    .notNull()
    .default('Pending'),
  shippingAddress: text('shipping_address').notNull().default(''),
  buyerPhone: text('buyer_phone').notNull().default(''),
  expectedDeliveryDate: text('expected_delivery_date').notNull().default(''),
  trackingNote: text('tracking_note').notNull().default(''),
  buyerConfirmedReceived: integer('buyer_confirmed_received').notNull().default(0),
  receivedAt: text('received_at').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/** Line items belonging to an order; carries sellerId for seller earnings. */
export const orderItems = sqliteTable('order_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('order_id').notNull(),
  bookId: integer('book_id').notNull(),
  title: text('title').notNull(),
  price: real('price').notNull(),
  qty: integer('qty').notNull().default(1),
  sellerId: integer('seller_id').notNull(),
});

/** Peer-to-peer book exchange requests. */
export const exchanges = sqliteTable('exchanges', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ownerId: integer('owner_id').notNull(),
  ownerName: text('owner_name').notNull(),
  ownerEmail: text('owner_email').notNull().default(''),
  requesterId: integer('requester_id').notNull(),
  requesterName: text('requester_name').notNull(),
  requesterEmail: text('requester_email').notNull().default(''),
  offeredBook: text('offered_book').notNull(),
  requestedBookId: integer('requested_book_id').notNull(),
  requestedBookTitle: text('requested_book_title').notNull(),
  message: text('message').notNull().default(''),
  status: text('status', { enum: ['Pending', 'Accepted', 'Rejected', 'Completed'] })
    .notNull()
    .default('Pending'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * Live activity: one row per registered user, upserted on every meaningful
 * action (catalog filter, book view, page turn). Powers the Admin MIS monitor.
 */
export const userActivity = sqliteTable('user_activity', {
  userId: integer('user_id').primaryKey(),
  userName: text('user_name').notNull(),
  userEmail: text('user_email').notNull(),
  role: text('role').notNull(),
  currentBookTitle: text('current_book_title').notNull().default('—'),
  currentPage: integer('current_page').notNull().default(0),
  totalPages: integer('total_pages').notNull().default(0),
  lastViewedCatalog: text('last_viewed_catalog').notNull().default('All Books'),
  lastAction: text('last_action').notNull().default('Registered'),
  updatedAt: text('updated_at').notNull(),
});

/** Reader bookmarks with optional notes. */
export const bookmarks = sqliteTable('bookmarks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  bookId: integer('book_id').notNull(),
  bookTitle: text('book_title').notNull().default(''),
  page: integer('page').notNull(),
  chapterTitle: text('chapter_title').notNull().default(''),
  note: text('note').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

/** Per-user, per-book reading progress (pages turned in the Digital Library). */
export const readingProgress = sqliteTable(
  'reading_progress',
  {
    userId: integer('user_id').notNull(),
    bookId: integer('book_id').notNull(),
    bookTitle: text('book_title').notNull().default(''),
    currentPage: integer('current_page').notNull().default(0),
    totalPages: integer('total_pages').notNull().default(0),
    pagesReadToday: integer('pages_read_today').notNull().default(0),
    lastReadDate: text('last_read_date').notNull().default(''),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] })],
);


/** Buyer <-> staff (seller/admin) chat conversations. One row per buyer+staff(+book) pair. */
export const chatConversations = sqliteTable('chat_conversations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  buyerId: integer('buyer_id').notNull(),
  buyerName: text('buyer_name').notNull(),
  buyerEmail: text('buyer_email').notNull().default(''),
  staffId: integer('staff_id').notNull(),
  staffName: text('staff_name').notNull(),
  staffEmail: text('staff_email').notNull().default(''),
  staffRole: text('staff_role').notNull(),
  bookId: integer('book_id').notNull().default(0),
  bookTitle: text('book_title').notNull().default(''),
  lastMessage: text('last_message').notNull().default(''),
  lastMessageAt: text('last_message_at').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/** Individual chat messages inside a conversation. */
export const chatMessages = sqliteTable('chat_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  conversationId: integer('conversation_id').notNull(),
  senderId: integer('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(),
  receiverId: integer('receiver_id').notNull(),
  receiverRole: text('receiver_role').notNull(),
  message: text('message').notNull(),
  isRead: integer('is_read').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

/** In-app / simulated email / simulated WhatsApp notifications. */
export const notifications = sqliteTable('notifications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  channel: text('channel').notNull().default('in-app'),
  orderId: integer('order_id').notNull().default(0),
  isRead: integer('is_read').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export type UserRow = typeof users.$inferSelect;
export type BookRow = typeof books.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type ExchangeRow = typeof exchanges.$inferSelect;
export type ActivityRow = typeof userActivity.$inferSelect;

export type ChatConversationRow = typeof chatConversations.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
