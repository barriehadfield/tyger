-- Tick sync database (D1). Apply with: npx wrangler d1 execute aikido-sync --remote --file schema.sql
CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER);
CREATE TABLE IF NOT EXISTS ticks (name TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (name, key));
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, key TEXT NOT NULL, value INTEGER NOT NULL, prev INTEGER NOT NULL, ts INTEGER NOT NULL, confirm INTEGER NOT NULL, UNIQUE (name, key, ts, confirm));
-- Anonymous usage (worker.js /usage): a random id per browser, which videos it opened (kind 'o') and how it marked them
-- (kind 'm', value 0/w/s/x). No name, no IP. Added Dec 2026: on an existing database run migrate-usage.sql instead.
CREATE TABLE IF NOT EXISTS usage (id INTEGER PRIMARY KEY AUTOINCREMENT, aid TEXT NOT NULL, kind TEXT NOT NULL, vid TEXT NOT NULL, value TEXT NOT NULL, ts INTEGER NOT NULL, got INTEGER NOT NULL, UNIQUE (aid, kind, vid, ts));
CREATE INDEX IF NOT EXISTS usage_vid ON usage (vid);
