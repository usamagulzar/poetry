-- Cloudflare D1 schema for poetry.usamagulzar.com
-- Run with: wrangler d1 execute poetry-db --file=scripts/schema.sql
-- Or paste into the D1 dashboard SQL console

CREATE TABLE IF NOT EXISTS poems (
  id          TEXT    PRIMARY KEY,
  title       TEXT    NOT NULL,
  type        TEXT    NOT NULL CHECK(type IN ('GHAZAL', 'NAZM', 'QITA')),
  stanza_size INTEGER NOT NULL DEFAULT 2,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  date        TEXT,
  lines       TEXT    NOT NULL  -- JSON array, e.g. '["line1","line2"]'
);

CREATE INDEX IF NOT EXISTS idx_poems_sort ON poems(sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_poems_type ON poems(type);
