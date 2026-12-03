// =====================================================================
// LabSpindle 3.0 — SQLite Database Layer (sql.js)
// =====================================================================

import initSqlJs from 'sql.js';

let db: any = null;
let SQL: any = null;

const DB_KEY = 'labspindle_db';

// Schema migrations
const MIGRATIONS = [
  // v1: Initial schema
  `
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    stage TEXT NOT NULL DEFAULT 'idea',
    priority TEXT NOT NULL DEFAULT 'Medium',
    start TEXT NOT NULL DEFAULT '',
    deadline TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    parts TEXT NOT NULL DEFAULT '[]',
    tags TEXT NOT NULL DEFAULT '[]',
    doi TEXT,
    collaborators TEXT NOT NULL DEFAULT '[]',
    attachments TEXT NOT NULL DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL DEFAULT '',
    reminder TEXT NOT NULL DEFAULT 'none',
    reminder_fired TEXT,
    agenda TEXT NOT NULL DEFAULT '[]',
    notes TEXT NOT NULL DEFAULT '',
    actions TEXT NOT NULL DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL,
    why TEXT NOT NULL DEFAULT '',
    start TEXT NOT NULL DEFAULT '',
    target TEXT NOT NULL,
    outputs TEXT NOT NULL DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS time_blocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day INTEGER NOT NULL DEFAULT 0,
    start TEXT NOT NULL DEFAULT '09:00',
    end TEXT NOT NULL DEFAULT '12:00',
    title TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'deep',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS literature_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doi TEXT,
    title TEXT NOT NULL DEFAULT '',
    authors TEXT NOT NULL DEFAULT '',
    journal TEXT NOT NULL DEFAULT '',
    year TEXT,
    abstract TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    project_id INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS protocols (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    steps TEXT NOT NULL DEFAULT '[]',
    category TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    project_id INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  INSERT OR IGNORE INTO settings (key, value) VALUES
    ('language', 'en'),
    ('theme', 'system'),
    ('notifications', 'true'),
    ('auto_backup', 'true'),
    ('backup_interval', '30'),
    ('ai_provider', 'none'),
    ('ai_api_key', ''),
    ('ai_model', ''),
    ('ai_ollama_url', 'http://localhost:11434');
  `,
  // v2: Multi-format documents (BoxOffice) — every protocol row gains a
  // document type: 'markdown' | 'word' | 'text' | 'python' | 'code' | ...
  `
  ALTER TABLE protocols ADD COLUMN doc_type TEXT NOT NULL DEFAULT 'markdown';
  `,
  // v3: Literature marking — star/flag papers for filtering and export
  `
  ALTER TABLE literature_notes ADD COLUMN marked INTEGER NOT NULL DEFAULT 0;
  `,
  // v4: Per-document settings (e.g., citation style) for BoxOffice documents
  `
  ALTER TABLE protocols ADD COLUMN settings TEXT NOT NULL DEFAULT '{}';
  `,
  // v5: File-backed BoxOffice documents store their on-disk path here
  `
  ALTER TABLE protocols ADD COLUMN file_path TEXT;
  `,
  // v6: AI provider configuration and chat conversations
  `
  CREATE TABLE IF NOT EXISTS ai_providers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    api_key TEXT NOT NULL DEFAULT '',
    base_url TEXT NOT NULL DEFAULT '',
    model TEXT NOT NULL DEFAULT '',
    mode TEXT NOT NULL DEFAULT 'chat',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ai_conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_id INTEGER,
    title TEXT NOT NULL DEFAULT '',
    messages TEXT NOT NULL DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  `,
  // v7: Literature PDF attachments — absolute path to the stored PDF copy
  `
  ALTER TABLE literature_notes ADD COLUMN pdf_path TEXT;
  `,
];

export async function initDB(): Promise<void> {
  if (db) return;
  
  const SQLModule = await initSqlJs({
    locateFile: (file: string) => `/${file}`,
  });
  SQL = SQLModule;

  // Try to load from localStorage (browser) or start fresh
  const saved = localStorage.getItem(DB_KEY);
  if (saved) {
    try {
      const uint8Array = new Uint8Array(JSON.parse(saved));
      db = new SQL.Database(uint8Array);
    } catch {
      // The existing payload could not be parsed. Preserve a copy under a
      // recovery key so the data is not silently destroyed when the fresh
      // database is saved below; surface the problem for support.
      localStorage.setItem(`${DB_KEY}_corrupt_${Date.now()}`, saved);
      console.error('LabSpindle: existing database payload could not be parsed. A copy was preserved under a recovery key and a new database was started.');
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
  }

  // Run migrations (idempotent: v2+ uses ALTER TABLE, which throws if the
  // column already exists — safe to ignore and continue)
  for (const migration of MIGRATIONS) {
    try {
      db.run(migration);
    } catch (err) {
      console.warn('Migration skipped (already applied?):', err);
    }
  }

  await saveDB();
}

export async function saveDB(): Promise<void> {
  if (!db) return;
  const data = db.export();
  const array = Array.from(data);
  localStorage.setItem(DB_KEY, JSON.stringify(array));
}

export function getDB() {
  if (!db) throw new Error('Database not initialized. Call initDB() first.');
  return db;
}

export function run(sql: string, params?: any[]): void {
  const database = getDB();
  database.run(sql, params);
}

export function query(sql: string, params?: any[]): any[] {
  const database = getDB();
  const stmt = database.prepare(sql);
  if (params && params.length > 0) stmt.bind(params);
  const results: any[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

export function exec(sql: string): void {
  getDB().run(sql);
}

// JSON helpers
export function toJSON(value: any): string {
  return JSON.stringify(value);
}

export function fromJSON(value: string | null): any {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// Export full database as binary
export function exportDB(): Uint8Array {
  return getDB().export();
}

// Import database from binary
export async function importDB(data: Uint8Array): Promise<void> {
  if (db) db.close();
  db = new SQL.Database(data);
  await saveDB();
}

// Reset database
export async function resetDB(): Promise<void> {
  if (db) db.close();
  db = new SQL.Database();
  for (const migration of MIGRATIONS) {
    try {
      db.run(migration);
    } catch (err) {
      console.warn('Migration skipped (already applied?):', err);
    }
  }
  await saveDB();
}
