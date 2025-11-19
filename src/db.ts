import { Database } from "bun:sqlite";

const DB_PATH = process.env.DATABASE_PATH || "./data/shortlink.db";

export const db = new Database(DB_PATH, { create: true });

// Enable WAL mode for better concurrent access
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

export interface Link {
  id: number;
  code: string;
  original_url: string;
  created_at: string;
  clicks: number;
}

// Migration system
export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      original_url TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      clicks INTEGER DEFAULT 0
    );
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_code ON links(code);
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      ip TEXT PRIMARY KEY,
      count INTEGER DEFAULT 1,
      window_start DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log("Database migrations completed successfully");
}

// Database queries
export const queries = {
  createLink: db.query<Link, [string, string]>(`
    INSERT INTO links (code, original_url)
    VALUES (?, ?)
    RETURNING *
  `),

  getLinkByCode: db.query<Link, [string]>(`
    SELECT * FROM links WHERE code = ?
  `),

  incrementClicks: db.query<void, [string]>(`
    UPDATE links SET clicks = clicks + 1 WHERE code = ?
  `),

  checkRateLimit: db.query<{ count: number; window_start: string }, [string]>(`
    SELECT count, window_start FROM rate_limits WHERE ip = ?
  `),

  updateRateLimit: db.query<void, [number, string]>(`
    UPDATE rate_limits SET count = ?, window_start = CURRENT_TIMESTAMP WHERE ip = ?
  `),

  insertRateLimit: db.query<void, [string]>(`
    INSERT INTO rate_limits (ip) VALUES (?)
    ON CONFLICT(ip) DO UPDATE SET count = 1, window_start = CURRENT_TIMESTAMP
  `),

  cleanupRateLimits: db.query<void, []>(`
    DELETE FROM rate_limits
    WHERE datetime(window_start, '+1 hour') < datetime('now')
  `),
};

// Run migrations if this file is executed directly
if (import.meta.main) {
  migrate();
}
