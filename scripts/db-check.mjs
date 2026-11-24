// Checks the storage connection and prints row counts.  Run:  npm run db:check
import { loadEnv } from '../server/env.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Show which env files exist (catches "gramseva.env.local.txt" on Windows) and what was loaded.
console.log('Env files found:');
for (const name of ['.env', '.env.local', '.env.local.txt', '.env.txt']) {
  const exists = fs.existsSync(path.join(ROOT, name));
  console.log(`  ${name.padEnd(16)} ${exists ? 'yes' : 'no'}`);
}
loadEnv(ROOT);
console.log('Settings loaded (password hidden):');
console.log('  MYSQL_HOST      ', process.env.MYSQL_HOST || '(empty: JSON file mode)');
console.log('  MYSQL_USER      ', process.env.MYSQL_USER || '(empty)');
console.log('  MYSQL_DATABASE  ', process.env.MYSQL_DATABASE || '(empty)');
console.log('  MYSQL_PASSWORD  ', process.env.MYSQL_PASSWORD ? `set, ${process.env.MYSQL_PASSWORD.length} characters` : 'EMPTY');
if (/[#'"\s]/.test(process.env.MYSQL_PASSWORD || '')) {
  console.log('  Warning: the password contains spaces, quotes or # which can be misread. Use letters and digits.');
}
console.log('');

const { getStore, COLLECTIONS, databaseErrorMessage } = await import('../server/store.js');
try {
  const store = await getStore();
  await store.ping();
  console.log('Connected to:', store.name);
  for (const c of COLLECTIONS) {
    const rows = await store.list(c, { limit: 1000 });
    console.log(`  ${c.padEnd(12)} ${rows.length} rows`);
  }
  console.log('OK');
  process.exit(0);
} catch (err) {
  console.error('Database check FAILED:', err.message);
  if (err.code) console.error('Error code:', err.code);
  const hint = databaseErrorMessage(err);
  if (hint) console.error('What to do:', hint);
  process.exit(1);
}
