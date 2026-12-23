-- One-off, Dec 2026: adds anonymous usage and a last-seen time per session to an existing database.
-- Run once, before deploying the Worker that uses them:
--   npx wrangler d1 execute aikido-sync --remote --file migrate-usage.sql
ALTER TABLE sessions ADD COLUMN seen INTEGER;
CREATE TABLE IF NOT EXISTS usage (id INTEGER PRIMARY KEY AUTOINCREMENT, aid TEXT NOT NULL, kind TEXT NOT NULL, vid TEXT NOT NULL, value TEXT NOT NULL, ts INTEGER NOT NULL, got INTEGER NOT NULL, UNIQUE (aid, kind, vid, ts));
CREATE INDEX IF NOT EXISTS usage_vid ON usage (vid);
