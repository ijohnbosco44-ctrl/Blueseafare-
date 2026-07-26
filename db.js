const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'marketplace.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  bio TEXT,
  registration_paid INTEGER DEFAULT 0,
  plan TEXT DEFAULT 'free', -- 'free' or 'pro'
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL, -- 'registration' or 'pro_upgrade'
  amount_naira INTEGER NOT NULL,
  reference TEXT NOT NULL, -- transaction ref / narration the payer typed in on their bank/Opay app
  status TEXT DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  verified_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  price_cents INTEGER NOT NULL,
  cover_image TEXT,
  file_path TEXT NOT NULL,
  file_original_name TEXT,
  affiliate_enabled INTEGER DEFAULT 0,
  commission_percent INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS affiliate_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  affiliate_id INTEGER NOT NULL,
  code TEXT UNIQUE NOT NULL,
  clicks INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (affiliate_id) REFERENCES users(id),
  UNIQUE(product_id, affiliate_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  seller_id INTEGER NOT NULL,
  buyer_name TEXT,
  buyer_email TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  affiliate_link_id INTEGER,
  affiliate_id INTEGER,
  commission_cents INTEGER DEFAULT 0,
  platform_fee_cents INTEGER DEFAULT 0,
  affiliate_platform_fee_cents INTEGER DEFAULT 0,
  affiliate_net_cents INTEGER DEFAULT 0,
  seller_earnings_cents INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',
  payment_ref TEXT,
  payment_provider TEXT DEFAULT 'demo',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (affiliate_link_id) REFERENCES affiliate_links(id)
);

CREATE TABLE IF NOT EXISTS payout_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  role TEXT NOT NULL, -- 'seller' or 'affiliate'
  status TEXT DEFAULT 'requested',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
`);

module.exports = db;
