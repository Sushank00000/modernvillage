import fs from 'node:fs';
import path from 'node:path';

// Values this loader set from .env files. They are replaced when the file changes.
// Real environment variables set by Windows or the terminal are never overwritten.
const fromFile = new Set();

// Loads .env and .env.local from the project root into process.env (server side only).
// Variables are NOT exposed to the browser unless they start with VITE_.
export function loadEnv(root) {
  for (const name of ['.env', '.env.local']) {
    const file = path.join(root, name);
    if (!fs.existsSync(file)) continue;
    const seenThisFile = new Set();
    for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = raw.replace(/^\uFEFF/, '');
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      const key = m[1];
      const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
      seenThisFile.add(key);
      if (process.env[key] === undefined || fromFile.has(key)) {
        process.env[key] = value;
        fromFile.add(key);
      }
    }
    // A key removed from the file is cleared too (unless it was set outside the project).
    for (const key of [...fromFile]) {
      if (!seenThisFile.has(key) && name === '.env.local') {
        delete process.env[key];
        fromFile.delete(key);
      }
    }
  }
}
