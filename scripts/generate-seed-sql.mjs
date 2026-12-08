import fs from 'fs';

const poems = JSON.parse(fs.readFileSync('src/data/poetry.json', 'utf8'));
let sql = '';

for (let i = 0; i < poems.length; i++) {
  const p = poems[i];
  const stanzaSize = p.stanzaSize ?? (p.type === 'NAZM' ? 0 : 2);
  const escapeStr = (s) => (s ? s.replace(/'/g, "''") : '');
  const id = escapeStr(p.id);
  const slugVal = p.slug ? `'${escapeStr(p.slug)}'` : 'NULL';
  const title = escapeStr(p.title);
  const type = escapeStr(p.type);
  const dateVal = p.date ? `'${escapeStr(p.date)}'` : 'NULL';
  const linesJson = escapeStr(JSON.stringify(p.lines));
  
  sql += `INSERT OR REPLACE INTO poems (id, slug, title, type, stanza_size, sort_order, date, lines) VALUES ('${id}', ${slugVal}, '${title}', '${type}', ${stanzaSize}, ${i}, ${dateVal}, '${linesJson}');\n`;
}

fs.writeFileSync('scripts/seed.sql', sql, 'utf8');
console.log(`Generated scripts/seed.sql with ${poems.length} poems`);
