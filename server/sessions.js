// Login sessions kept in the database, so they survive server restarts and sleeping.
// Only a SHA-256 hash of each token is stored; the raw token exists only in the browser.
import crypto from 'node:crypto';

const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

export function tokenFrom(req) {
  return String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
}

// Removes expired sessions so the table stays small.
async function cleanExpired(store) {
  const now = Date.now();
  for (const s of await store.list('sessions', { limit: 1000 })) {
    if (new Date(s.expires_at).getTime() < now) await store.remove('sessions', s.id);
  }
}

export async function createSession(store, kind, subjectId, ttlMs) {
  await cleanExpired(store);
  const token = crypto.randomBytes(24).toString('hex');
  const now = new Date().toISOString();
  await store.insert('sessions', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    token_hash: hashToken(token), kind, subject_id: subjectId,
    expires_at: new Date(Date.now() + ttlMs).toISOString(),
  });
  return token;
}

// Returns the subject id (citizen, member or manager) for a valid session of that kind, or null.
export async function subjectFor(store, req, kind) {
  const token = tokenFrom(req);
  if (!token) return null;
  const h = hashToken(token);
  const s = (await store.list('sessions', { limit: 1000 })).find(x => x.token_hash === h && x.kind === kind);
  if (!s) return null;
  if (new Date(s.expires_at).getTime() < Date.now()) {
    await store.remove('sessions', s.id);
    return null;
  }
  return s.subject_id;
}

// Log out: forget this session on the server.
export async function endSession(store, req) {
  const token = tokenFrom(req);
  if (!token) return;
  const h = hashToken(token);
  for (const s of (await store.list('sessions', { limit: 1000 })).filter(x => x.token_hash === h)) {
    await store.remove('sessions', s.id);
  }
}
