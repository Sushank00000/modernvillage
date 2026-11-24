// Loads panchayats from data/panchayats.csv into the database (MySQL or JSON file).
//   npm run db:panchayats
// Existing panchayats are matched by name and updated; new names are added.
// Required columns: taluk, name. Coordinates and email can be filled later (see geocode script).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadEnv } from '../server/env.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnv(ROOT);
const file = path.join(ROOT, 'data', 'panchayats.csv');
if (!fs.existsSync(file)) { console.error('Missing data/panchayats.csv'); process.exit(1); }

// Minimal CSV reader: handles quoted fields with commas.
export function parseCsv(text) {
  const rows = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    const cells = []; let cur = ''; let quoted = false;
    for (const ch of rawLine) {
      if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) { cells.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    cells.push(cur.trim());
    rows.push(cells);
  }
  const [header, ...data] = rows;
  return data.map(cells => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ''])));
}

export function toPanchayat(r) {
  const lat = r.latitude === '' ? null : Number(r.latitude);
  const lon = r.longitude === '' ? null : Number(r.longitude);
  return {
    name: r.name,
    taluk: r.taluk || '',
    latitude: Number.isFinite(lat) ? lat : null,
    longitude: Number.isFinite(lon) ? lon : null,
    radius_meters: Number(r.radius_meters) || 5000,
    official_email: r.official_email || '',
    area_description: r.area_description || '',
    source: 'csv',
  };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('import-panchayats.mjs')) {
  const { getStore } = await import('../server/store.js');
  const rows = parseCsv(fs.readFileSync(file, 'utf8')).filter(r => r.name);
  const store = await getStore();
  const existing = await store.list('panchayats', { limit: 1000 });
  let added = 0, updated = 0, missingPlace = 0;
  for (const r of rows) {
    const p = toPanchayat(r);
    if (p.latitude == null || p.longitude == null) missingPlace++;
    const match = existing.find(e => e.name.toLowerCase() === p.name.toLowerCase());
    if (match) {
      // Blank cells in the CSV leave the existing value alone.
      const changes = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== ''));
      await store.update('panchayats', match.id, changes);
      updated++;
    } else {
      const now = new Date().toISOString();
      await store.insert('panchayats', { id: crypto.randomUUID(), created_date: now, updated_date: now, ...p });
      added++;
    }
  }
  console.log(`Panchayats in CSV: ${rows.length}. Added ${added}, updated ${updated}.`);
  if (missingPlace) console.log(`${missingPlace} have no coordinates yet. Run: npm run db:geocode`);
  console.log('Done.');
  process.exit(0);
}
