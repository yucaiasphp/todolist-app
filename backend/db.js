const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'data', 'todolist.db');

const fs = require('fs');
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── Tables ───────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    feishu_app_id TEXT DEFAULT '',
    feishu_app_secret TEXT DEFAULT '',
    feishu_receive_id TEXT DEFAULT '',
    feishu_receive_id_type TEXT DEFAULT 'open_id',
    notify_enabled INTEGER DEFAULT 0,
    is_admin INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME DEFAULT NULL
  );

  CREATE TABLE IF NOT EXISTS domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    label TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    domain TEXT NOT NULL DEFAULT 'personal',
    note TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    content TEXT DEFAULT '',
    domain TEXT NOT NULL DEFAULT 'personal',
    contact_id INTEGER,
    remind_at DATETIME,
    reminder_sent_at DATETIME,
    status TEXT NOT NULL DEFAULT 'pending',
    priority TEXT NOT NULL DEFAULT 'normal',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_domain ON tasks(domain);
  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
  CREATE INDEX IF NOT EXISTS idx_tasks_remind ON tasks(remind_at);
  CREATE INDEX IF NOT EXISTS idx_contacts_domain ON contacts(domain);

  CREATE TABLE IF NOT EXISTS contact_domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_id INTEGER NOT NULL,
    domain TEXT NOT NULL,
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
    UNIQUE(contact_id, domain)
  );

  CREATE TABLE IF NOT EXISTS invite_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    created_by INTEGER NOT NULL,
    used_by INTEGER DEFAULT NULL,
    used_at DATETIME DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (used_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS api_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    key_hash TEXT UNIQUE NOT NULL,
    key_prefix TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_used_at DATETIME DEFAULT NULL,
    revoked INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// ─── Seed admin user ──────────────────────────────────────
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
if (userCount.count === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (username, password, is_admin, status) VALUES (?, ?, 1, "active")').run('admin', hash);
}

// ─── Migrations (additive only, never destructive) ────────
function addColumnIfMissing(table, column, definition) {
  try {
    db.prepare(`SELECT ${column} FROM ${table} LIMIT 1`).get();
  } catch {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

addColumnIfMissing('users', 'is_admin', 'INTEGER DEFAULT 0');
addColumnIfMissing('users', 'status', "TEXT DEFAULT 'active'");
addColumnIfMissing('users', 'last_login', 'DATETIME DEFAULT NULL');

addColumnIfMissing('users', 'feishu_open_id', "TEXT DEFAULT ''");
addColumnIfMissing('users', 'feishu_encrypt_key', "TEXT DEFAULT ''");
addColumnIfMissing('tasks', 'user_id', 'INTEGER DEFAULT 1');
addColumnIfMissing('contacts', 'user_id', 'INTEGER DEFAULT 1');

// History archive: completed tasks move to history 7 days after completion
addColumnIfMissing('tasks', 'completed_at', 'DATETIME DEFAULT NULL');
addColumnIfMissing('tasks', 'archived', 'INTEGER DEFAULT 0');
addColumnIfMissing('tasks', 'archived_at', 'DATETIME DEFAULT NULL');

// Backfill: legacy completed tasks get completed_at from their last update (UTC)
db.prepare(`
  UPDATE tasks SET completed_at = updated_at
  WHERE status = 'completed' AND completed_at IS NULL
`).run();

db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_archived ON tasks(user_id, archived)`);

// Ensure first user is admin
db.prepare('UPDATE users SET is_admin = 1 WHERE id = 1 AND is_admin = 0').run();

// Create user_id indexes AFTER migration (column may not exist before)
db.exec(`CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id)`);

// Migration: map domain keys to labels in tasks/contacts
try {
  const domains = db.prepare('SELECT key, label FROM domains').all();
  for (const d of domains) {
    if (d.key !== d.label) {
      db.prepare('UPDATE tasks SET domain = ? WHERE domain = ?').run(d.label, d.key);
      db.prepare('UPDATE contacts SET domain = ? WHERE domain = ?').run(d.label, d.key);
      db.prepare('UPDATE domains SET key = ? WHERE key = ?').run(d.label, d.key);
    }
  }
} catch (e) { /* domains table might not exist yet */ }

// Seed contacts (demo data removed — user starts fresh)

// Migrate existing contact domains to junction table
const cdCount = db.prepare('SELECT COUNT(*) as count FROM contact_domains').get();
if (cdCount.count === 0) {
  const existingContacts = db.prepare("SELECT id, domain FROM contacts WHERE domain IS NOT NULL AND domain != ''").all();
  if (existingContacts.length > 0) {
    const ins = db.prepare('INSERT OR IGNORE INTO contact_domains (contact_id, domain) VALUES (?, ?)');
    for (const c of existingContacts) {
      ins.run(c.id, c.domain);
    }
  }
}

// Seed tasks (demo data removed — user starts fresh)

module.exports = db;
