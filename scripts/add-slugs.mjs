#!/usr/bin/env node
/**
 * Optional: the site already does this by itself on its first database call
 * (see ensureSlugColumn in src/lib/d1.ts). Use this to do it by hand / preview it.
 *
 * Gives every poem in the live D1 database a link (slug) made from its first
 * line in Roman Urdu.
 *
 *   node scripts/add-slugs.mjs            -> dry run, shows what WOULD change
 *   node scripts/add-slugs.mjs --apply    -> adds the column and writes the slugs
 *
 * Needs CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN (read from .env.local).
 * Safe to run more than once: poems that already have a slug are left alone.
 * Poems added through /admin that are not in src/data/poetry.json are listed
 * at the end — open them in /admin and fill in the Roman Urdu first line.
 */

import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

for (const f of ['.env.local', '.env']) {
  const p = join(root, f);
  if (!existsSync(p)) continue;
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const { CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN } = process.env;
if (!CF_ACCOUNT_ID || !CF_D1_DATABASE_ID || !CF_API_TOKEN) {
  console.error('Missing CF_ACCOUNT_ID / CF_D1_DATABASE_ID / CF_API_TOKEN (put them in .env.local)');
  process.exit(1);
}
const apply = process.argv.includes('--apply');
const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DATABASE_ID}/query`;

async function q(sql, params = []) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const d = await r.json();
  if (!d.success) throw new Error(JSON.stringify(d.errors));
  return d.result[0].results;
}

const known = new Map(
  JSON.parse(readFileSync(join(root, 'src', 'data', 'poetry.json'), 'utf8')).map((p) => [p.id, p.slug])
);

// 1. Column + unique index
const cols = await q('PRAGMA table_info(poems)');
const hasSlug = cols.some((c) => c.name === 'slug');
if (!hasSlug) {
  console.log(apply ? 'Adding slug column…' : 'Would add slug column');
  if (apply) await q('ALTER TABLE poems ADD COLUMN slug TEXT');
}
if (apply) await q('CREATE UNIQUE INDEX IF NOT EXISTS idx_poems_slug ON poems(slug)');

// 2. Fill slugs
const rows = await q(hasSlug || apply ? 'SELECT id, slug FROM poems ORDER BY sort_order' : 'SELECT id FROM poems ORDER BY sort_order');
let set = 0;
const missing = [];
for (const row of rows) {
  if (row.slug) continue;
  const slug = known.get(row.id);
  if (!slug) {
    missing.push(row.id);
    continue;
  }
  console.log(`  ${row.id}  →  /${slug}`);
  if (apply) await q('UPDATE poems SET slug = ? WHERE id = ?', [slug, row.id]);
  set++;
}

console.log(`\n${apply ? 'APPLIED' : 'DRY RUN'}: ${set} poems ${apply ? 'got' : 'would get'} a link.`);
if (missing.length) {
  console.log(`\nThese poems were added in /admin and need their Roman Urdu first line filled in there:`);
  for (const id of missing) console.log(`  - ${id}`);
}
if (!apply) console.log('\nRun again with --apply to write the changes.');
