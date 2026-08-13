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
    zotero_key TEXT,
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
    ('zotero_port', '23119'),
    ('ai_provider', 'none'),
    ('ai_api_key', ''),
    ('ai_model', ''),
    ('ai_ollama_url', 'http://localhost:11434');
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
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
  }

  // Run migrations
  for (const migration of MIGRATIONS) {
    db.run(migration);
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

export function query(sql: string, _params?: any[]): any[] {
  const database = getDB();
  const stmt = database.prepare(sql);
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
    db.run(migration);
  }
  await saveDB();
}
