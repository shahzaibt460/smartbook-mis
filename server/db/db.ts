import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

// Resolve <root>/server/data in both dev (server/db) and prod (dist-server/db) layouts.
const rootDir = fs.existsSync(path.join(__dirname, '..', '..', 'package.json'))
  ? path.join(__dirname, '..', '..')
  : path.join(__dirname, '..');
const dataDir = path.join(rootDir, 'server', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'smartbook.db');

export const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = DELETE'); // single-file DB: everything lives in smartbook.db
sqlite.pragma('foreign_keys = ON');

/** Create tables if they do not exist (kept in sync with schema.ts). */
export function initDb() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'buyer',
      status TEXT NOT NULL DEFAULT 'active',
      daily_goal_pages INTEGER NOT NULL DEFAULT 20,
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      seller_name TEXT NOT NULL DEFAULT 'SmartBook Catalog',
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      condition TEXT NOT NULL DEFAULT 'New',
      price REAL NOT NULL,
      original_price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      cover_url TEXT NOT NULL DEFAULT '',
      cover_color TEXT NOT NULL DEFAULT '#14532d',
      description TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 4.5,
      chapters_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      buyer_id INTEGER NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_email TEXT NOT NULL,
      total_amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
      status TEXT NOT NULL DEFAULT 'Pending',
      shipping_address TEXT NOT NULL DEFAULT '',
      buyer_phone TEXT NOT NULL DEFAULT '',
      expected_delivery_date TEXT NOT NULL DEFAULT '',
      tracking_note TEXT NOT NULL DEFAULT '',
      buyer_confirmed_received INTEGER NOT NULL DEFAULT 0,
      received_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      price REAL NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      seller_id INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS exchanges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL,
      owner_name TEXT NOT NULL,
      owner_email TEXT NOT NULL DEFAULT '',
      requester_id INTEGER NOT NULL,
      requester_name TEXT NOT NULL,
      requester_email TEXT NOT NULL DEFAULT '',
      offered_book TEXT NOT NULL,
      requested_book_id INTEGER NOT NULL,
      requested_book_title TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_activity (
      user_id INTEGER PRIMARY KEY,
      user_name TEXT NOT NULL,
      user_email TEXT NOT NULL,
      role TEXT NOT NULL,
      current_book_title TEXT NOT NULL DEFAULT '—',
      current_page INTEGER NOT NULL DEFAULT 0,
      total_pages INTEGER NOT NULL DEFAULT 0,
      last_viewed_catalog TEXT NOT NULL DEFAULT 'All Books',
      last_action TEXT NOT NULL DEFAULT 'Registered',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      book_title TEXT NOT NULL DEFAULT '',
      page INTEGER NOT NULL,
      chapter_title TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reading_progress (
      user_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      book_title TEXT NOT NULL DEFAULT '',
      current_page INTEGER NOT NULL DEFAULT 0,
      total_pages INTEGER NOT NULL DEFAULT 0,
      pages_read_today INTEGER NOT NULL DEFAULT 0,
      last_read_date TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, book_id)
    );

    CREATE TABLE IF NOT EXISTS chat_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_email TEXT NOT NULL DEFAULT '',
      staff_id INTEGER NOT NULL,
      staff_name TEXT NOT NULL,
      staff_email TEXT NOT NULL DEFAULT '',
      staff_role TEXT NOT NULL,
      book_id INTEGER NOT NULL DEFAULT 0,
      book_title TEXT NOT NULL DEFAULT '',
      last_message TEXT NOT NULL DEFAULT '',
      last_message_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (buyer_id, staff_id, book_id)
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      receiver_id INTEGER NOT NULL,
      receiver_role TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages (conversation_id, id);
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'in-app',
      order_id INTEGER NOT NULL DEFAULT 0,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, id);
  `);

  // ---- Migrations for pre-existing databases (add columns if missing) ----
  const addColumn = (table: string, column: string, ddl: string) => {
    const cols = sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
    }
  };
  addColumn('users', 'phone', "TEXT NOT NULL DEFAULT ''");
  addColumn('orders', 'buyer_phone', "TEXT NOT NULL DEFAULT ''");
  addColumn('orders', 'expected_delivery_date', "TEXT NOT NULL DEFAULT ''");
  addColumn('orders', 'tracking_note', "TEXT NOT NULL DEFAULT ''");
  addColumn('orders', 'buyer_confirmed_received', "INTEGER NOT NULL DEFAULT 0");
  addColumn('orders', 'received_at', "TEXT NOT NULL DEFAULT ''");
}

initDb();
export const db = drizzle(sqlite, { schema });
