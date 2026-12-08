#!/usr/bin/env node
/**
 * Seed the Cloudflare D1 database with data from src/data/poetry.json.
 *
 * Usage:
 *   node scripts/seed-d1.mjs
 *
 * Required env vars (can be in a .env file or set in your shell):
 *   CF_ACCOUNT_ID
 *   CF_D1_DATABASE_ID
 *   CF_API_TOKEN
 *
 * The script will INSERT OR REPLACE, so it's safe to run multiple times.
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// ── Load .env if present ─────────────────────────────────────────────────────
try {
  const envPath = join(dirname(fileURLToPath(import.meta.url)), '..', '.env.local');
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const [key, ...rest] = line.split('=');
    if (key && rest.length) process.env[key.trim()] = rest.join('=').trim();
  }
} catch {
  // .env.local not found — relying on shell env
}

const { CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN } = process.env;

if (!CF_ACCOUNT_ID || !CF_D1_DATABASE_ID || !CF_API_TOKEN) {
  console.error('❌  Missing env vars: CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN');
  process.exit(1);
}

const BASE_URL = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DATABASE_ID}/query`;

async function d1Query(sql, params = []) {
  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CF_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });

  const data = await res.json();
  if (!data.success) {
    throw new Error(`D1 error: ${JSON.stringify(data.errors)}`);
  }
  return data.result[0].results;
}

// ── Load poems ───────────────────────────────────────────────────────────────
const jsonPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'poetry.json');
const poems = JSON.parse(readFileSync(jsonPath, 'utf-8'));

console.log(`📚  Seeding ${poems.length} poems into D1…\n`);

let inserted = 0;
let skipped = 0;

for (let i = 0; i < poems.length; i++) {
  const poem = poems[i];
  const stanzaSize = poem.stanzaSize ?? (poem.type === 'NAZM' ? 0 : 2);

  try {
    await d1Query(
      `INSERT OR REPLACE INTO poems (id, slug, title, type, stanza_size, sort_order, date, lines)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        poem.id,
        poem.slug ?? null,
        poem.title,
        poem.type,
        stanzaSize,
        i,                              // sort_order = original array index
        poem.date ?? null,
        JSON.stringify(poem.lines),
      ]
    );
    console.log(`  ✅  [${i + 1}/${poems.length}] ${poem.id}`);
    inserted++;
  } catch (err) {
    console.error(`  ❌  [${i + 1}/${poems.length}] ${poem.id}: ${err.message}`);
    skipped++;
  }
}

console.log(`\n✨  Done — ${inserted} inserted, ${skipped} failed.`);
