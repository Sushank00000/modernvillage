// Panchayat sign-in with one shared password per panchayat office (no separate member accounts).
// The panchayat is chosen at login and bound to the session, so each session can only act on
// its own panchayat's reports. The password is a server setting (PANCHAYAT_PASSWORD), never sent
// to the browser.
import crypto from 'node:crypto';
import { HttpError } from './errors.js';

const SESSION_MS = 12 * 3600e3;
const sessions = new Map(); // token -> { panchayat_name, expires }

function passwordMatches(given) {
  const expected = process.env.PANCHAYAT_PASSWORD || '';
  if (!expected) throw new HttpError(503, 'Panchayat login is not configured. Set PANCHAYAT_PASSWORD on the server.');
  const a = Buffer.from(String(given || ''));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function loginMember(store, { panchayat_name, password }) {
  const name = String(panchayat_name || '').trim();
  const known = (await store.list('panchayats', { limit: 1000 })).find(p => p.name === name);
  if (!known) throw new HttpError(400, 'Choose your panchayat');
  if (!passwordMatches(password)) throw new HttpError(401, 'Wrong password');
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { panchayat_name: known.name, expires: Date.now() + SESSION_MS });
  return { token, member: { name: known.name, panchayat_name: known.name } };
}

// Returns { name, panchayat_name } for the logged-in panchayat session, or throws 401.
export async function currentMember(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const s = sessions.get(token);
  if (!s || s.expires < Date.now()) {
    sessions.delete(token);
    throw new HttpError(401, 'Log in as a panchayat to continue');
  }
  return { name: s.panchayat_name, panchayat_name: s.panchayat_name };
}

export function publicMember(m) {
  return { name: m.name, panchayat_name: m.panchayat_name };
}

export function _resetMembers() {
  sessions.clear();
}

