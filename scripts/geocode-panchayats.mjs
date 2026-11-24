// Fills missing latitude/longitude in data/panchayats.csv using OpenStreetMap (Nominatim).
//   npm run db:geocode            fill blank rows (only results inside Udupi district)
//   npm run db:geocode -- --check  list existing points that fall outside Udupi district
// Results are approximate: check each one on the map before relying on it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './import-panchayats.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(ROOT, 'data', 'panchayats.csv');
const CHECK_ONLY = process.argv.includes('--check');

// Approximate bounding box of Udupi district (west, north, east, south).
const BOX = { west: 74.45, north: 13.95, east: 75.20, south: 13.00 };
const VIEWBOX = `${BOX.west},${BOX.north},${BOX.east},${BOX.south}`;
const inside = (lat, lon) => lat <= BOX.north && lat >= BOX.south && lon >= BOX.west && lon <= BOX.east;

const text = fs.readFileSync(file, 'utf8');
const rows = parseCsv(text);
const header = text.split(/\r?\n/).find(l => l.trim() && !l.startsWith('#')).split(',');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const UA = { 'User-Agent': 'ModernVillage-panchayat-import/1.0 (local admin tool)' };

async function search(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&bounded=1&viewbox=${VIEWBOX}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: UA });
  const hits = await res.json();
  await sleep(1100);
  return hits[0] || null;
}

if (CHECK_ONLY) {
  let flagged = 0;
  for (const r of rows) {
    if (r.latitude === '' || r.longitude === '') continue;
    if (!inside(Number(r.latitude), Number(r.longitude))) {
      flagged++;
      console.log(`outside  ${r.name} (${r.taluk}): ${r.latitude}, ${r.longitude}`);
    }
  }
  console.log(flagged ? `${flagged} points are outside Udupi district. Clear them and run npm run db:geocode, or enter them by hand.` : 'All existing points are inside Udupi district.');
  process.exit(0);
}

let done = 0;
let missing = 0;
for (const r of rows) {
  if (r.latitude !== '' && r.longitude !== '') continue;
  missing++;
  const village = r.name.replace(/\s+Gram Panchayat$/i, '').trim();
  const block = r.taluk ? `${r.taluk} block` : '';
  const queries = [
    `${village}, ${block}, Udupi district, Karnataka`,
    `${village}, Udupi district, Karnataka`,
    `${village} village, ${block}, Karnataka`,
  ];
  let found = null;
  try {
    for (const q of queries) {
      const hit = await search(q);
      if (hit && inside(Number(hit.lat), Number(hit.lon))) { found = hit; break; }
    }
  } catch (err) {
    console.log(`error  ${r.name}: ${err.message}`);
    continue;
  }
  if (found) {
    r.latitude = Number(found.lat).toFixed(6);
    r.longitude = Number(found.lon).toFixed(6);
    done++;
    console.log(`found  ${r.name}: ${r.latitude}, ${r.longitude}`);
  } else {
    console.log(`none   ${r.name}: enter the coordinates by hand`);
  }
}

const out = [header.join(','), ...rows.map(r => header.map(h => (r[h] ?? '').includes(',') ? `"${r[h]}"` : (r[h] ?? '')).join(','))];
fs.writeFileSync(file, out.join('\n') + '\n');
console.log(`Looked up ${missing} blank rows, found ${done}. Next: npm run db:panchayats`);
