/**
 * Cloudflare D1 REST API client.
 * Used server-side only — never import this in client components.
 *
 * Required environment variables:
 *   CF_ACCOUNT_ID    — Cloudflare account ID
 *   CF_D1_DATABASE_ID — D1 database ID
 *   CF_API_TOKEN     — Cloudflare API token with D1:Edit permission
 */

import type { Poem } from './types';
import bundledPoems from '../data/poetry.json';

interface D1Row {
  id: string;
  slug?: string | null; // added by scripts/add-slugs.mjs
  title: string;
  type: 'GHAZAL' | 'NAZM' | 'QITA';
  stanza_size: number;
  sort_order: number;
  date: string | null;
  lines: string; // JSON-stringified string[]
}

interface D1Response<T> {
  success: boolean;
  errors: { code: number; message: string }[];
  result: [{ results: T[]; success: boolean; meta: Record<string, unknown> }];
}

function getBaseUrl(): string {
  const accountId = process.env.CF_ACCOUNT_ID;
  const databaseId = process.env.CF_D1_DATABASE_ID;
  if (!accountId || !databaseId) {
    throw new Error('Missing CF_ACCOUNT_ID or CF_D1_DATABASE_ID environment variables');
  }
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
}

async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: (string | number | null)[] = []
): Promise<T[]> {
  const token = process.env.CF_API_TOKEN;
  if (!token) throw new Error('Missing CF_API_TOKEN environment variable');

  const res = await fetch(getBaseUrl(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
    // No caching — always fresh from D1
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`D1 API HTTP error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as D1Response<T>;

  if (!data.success || !data.result[0]?.success) {
    throw new Error(`D1 query failed: ${JSON.stringify(data.errors)}`);
  }

  return data.result[0].results;
}

function parseRow(row: D1Row): Poem {
  return {
    id: row.id,
    slug: row.slug ?? null,
    title: row.title,
    type: row.type,
    stanzaSize: row.stanza_size,
    sort_order: row.sort_order,
    date: row.date,
    lines: JSON.parse(row.lines) as string[],
  };
}

// ─── Self-migration: Roman Urdu links (slug column) ──────────────────────────
// The first database call after deploying adds the `slug` column if it is
// missing, and gives every poem from src/data/poetry.json its Roman Urdu link.
// After that it is a single cheap check per server start.

const KNOWN_SLUGS = new Map(
  (bundledPoems as { id: string; slug?: string }[]).filter((p) => p.slug).map((p) => [p.id, p.slug as string])
);

let schemaReady: Promise<void> | null = null;

function ensureSlugColumn(): Promise<void> {
  schemaReady ??= (async () => {
    const cols = await d1Query<{ name: string }>('PRAGMA table_info(poems)');
    if (!cols.some((c) => c.name === 'slug')) {
      try {
        await d1Query('ALTER TABLE poems ADD COLUMN slug TEXT');
      } catch (err) {
        // Another server instance may have added it at the same moment.
        if (!/duplicate column/i.test(String(err))) throw err;
      }
    }
    await d1Query('CREATE UNIQUE INDEX IF NOT EXISTS idx_poems_slug ON poems(slug)');

    const missing = await d1Query<{ id: string }>('SELECT id FROM poems WHERE slug IS NULL');
    for (const { id } of missing) {
      const slug = KNOWN_SLUGS.get(id);
      if (!slug) continue; // added in /admin — fill in its Roman Urdu line there
      await d1Query('UPDATE poems SET slug = ? WHERE id = ? AND slug IS NULL', [slug, id]).catch(() => {});
    }
  })().catch((err) => {
    schemaReady = null; // try again on the next request
    throw err;
  });
  return schemaReady;
}

// ─── Public read API (used by public page.tsx) ───────────────────────────────

export async function getAllPoems(): Promise<Poem[]> {
  await ensureSlugColumn();
  const rows = await d1Query<D1Row>('SELECT * FROM poems ORDER BY sort_order ASC, rowid ASC');
  return rows.map(parseRow);
}

export async function getPoemById(id: string): Promise<Poem | null> {
  const rows = await d1Query<D1Row>('SELECT * FROM poems WHERE id = ?', [id]);
  return rows.length ? parseRow(rows[0]) : null;
}

export async function getPoemBySlug(slug: string): Promise<Poem | null> {
  await ensureSlugColumn();
  const rows = await d1Query<D1Row>('SELECT * FROM poems WHERE slug = ? OR id = ? LIMIT 1', [slug, slug]);
  return rows.length ? parseRow(rows[0]) : null;
}

/** Returns `slug`, or `slug-2`, `slug-3`… if another poem already uses it. */
export async function uniqueSlug(slug: string, exceptId?: string): Promise<string> {
  await ensureSlugColumn();
  const rows = await d1Query<{ slug: string }>(
    "SELECT slug FROM poems WHERE (slug = ? OR slug LIKE ?) AND id != ?",
    [slug, `${slug}-%`, exceptId ?? '']
  );
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(slug)) return slug;
  let n = 2;
  while (taken.has(`${slug}-${n}`)) n++;
  return `${slug}-${n}`;
}

// ─── Admin write API ──────────────────────────────────────────────────────────

export async function createPoem(poem: Omit<Poem, 'sort_order'>): Promise<void> {
  await ensureSlugColumn();
  const maxRows = await d1Query<{ max_order: number | null }>(
    'SELECT MAX(sort_order) as max_order FROM poems'
  );
  const maxOrder = maxRows[0]?.max_order ?? -1;

  await d1Query(
    'INSERT INTO poems (id, slug, title, type, stanza_size, sort_order, date, lines) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [poem.id, poem.slug, poem.title, poem.type, poem.stanzaSize, maxOrder + 1, poem.date, JSON.stringify(poem.lines)]
  );
}

export async function updatePoem(id: string, patch: Partial<Omit<Poem, 'id'>>): Promise<void> {
  await ensureSlugColumn();
  const sets: string[] = [];
  const params: (string | number | null)[] = [];

  if (patch.slug !== undefined)       { sets.push('slug = ?');        params.push(patch.slug); }
  if (patch.title !== undefined)      { sets.push('title = ?');       params.push(patch.title); }
  if (patch.type !== undefined)       { sets.push('type = ?');        params.push(patch.type); }
  if (patch.stanzaSize !== undefined) { sets.push('stanza_size = ?'); params.push(patch.stanzaSize); }
  if (patch.sort_order !== undefined) { sets.push('sort_order = ?');  params.push(patch.sort_order); }
  if (patch.date !== undefined)       { sets.push('date = ?');        params.push(patch.date); }
  if (patch.lines !== undefined)      { sets.push('lines = ?');       params.push(JSON.stringify(patch.lines)); }

  if (!sets.length) return;
  params.push(id);
  await d1Query(`UPDATE poems SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function deletePoem(id: string): Promise<void> {
  await d1Query('DELETE FROM poems WHERE id = ?', [id]);
}

export async function bulkUpdateOrder(orders: { id: string; sort_order: number }[]): Promise<void> {
  // D1 REST doesn't natively support multi-statement batches via /query.
  // For an admin panel with ≤200 poems this sequential approach is fine.
  for (const { id, sort_order } of orders) {
    await d1Query('UPDATE poems SET sort_order = ? WHERE id = ?', [sort_order, id]);
  }
}

// ─── Config check ─────────────────────────────────────────────────────────────

/** Returns true when all Cloudflare env vars are configured. */
export function isD1Configured(): boolean {
  return !!(
    process.env.CF_ACCOUNT_ID &&
    process.env.CF_D1_DATABASE_ID &&
    process.env.CF_API_TOKEN
  );
}
