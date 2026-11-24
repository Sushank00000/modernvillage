// Copies data/db.json into MySQL. Run once, after setting MYSQL_* in .env.local:
//   npm run db:migrate
// Rows keep their original ids and dates. Rows already in MySQL are skipped.
import { loadEnv } from '../server/env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnv(ROOT);

if (!process.env.MYSQL_HOST) { console.error('Set MYSQL_HOST in .env.local first.'); process.exit(1); }
const file = path.join(ROOT, 'data', 'db.json');
if (!fs.existsSync(file)) { console.error('No data/db.json to migrate.'); process.exit(1); }

const { getStore, COLLECTIONS } = await import('../server/store.js');
const source = JSON.parse(fs.readFileSync(file, 'utf8'));
const store = await getStore();

for (const coll of COLLECTIONS) {
  const rows = source[coll] || [];
  const current = await store.list(coll, { limit: 1000 });
  const existingIds = new Set(current.map(r => r.id));
  // Sample panchayats and schemes are seeded on first start with new ids, so match them by name.
  const existingNames = new Set(current.map(r => String(r.name || '').toLowerCase()));
  let copied = 0;
  let skipped = 0;
  for (const row of rows) {
    const dupe = existingIds.has(row.id) || (row.name && (coll === 'panchayats' || coll === 'schemes') && existingNames.has(String(row.name).toLowerCase()));
    if (dupe) { skipped++; continue; }
    // store.insert is the MySQL driver's insert; it keeps the original id and dates.
    await store.insert(coll, row);
    copied++;
  }
  console.log(`${coll.padEnd(12)} copied ${copied}, skipped ${skipped} (already present)`);
}
console.log('Migration finished.');
