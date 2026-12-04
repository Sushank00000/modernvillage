// ModernVillage backend, mounted inside the Vite dev/preview server (see vite.config.js).
// Storage: MySQL when MYSQL_HOST is set, otherwise data/db.json (see server/store.js).
// AI: Claude, Gemini or OpenAI, chosen with AI_PROVIDER (see server/ai.js).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './env.js';
import { getStore, DEFAULTS, COLLECTIONS, stripMeta, databaseErrorMessage } from './store.js';
import { HttpError } from './errors.js';
import { hashPassword, verifyPassword, validUsername } from './passwords.js';
import { requestOtp, verifyOtp, currentCitizen, checkDailyLimit, maskPhone, maskEmail, blockActive } from './citizens.js';
import { loginMember, currentMember, publicMember, logoutMember } from './members.js';
import { createSession, subjectFor, endSession } from './sessions.js';
import { curatedAnswer, cleanAiReply } from './answers.js';
import { publicKey, saveSubscription, removeSubscription, notifyNewReport, notifyCitizen, PANCHAYAT_MESSAGE_ALERT } from './push.js';

import { logoutCitizen } from './citizens.js';
import { aiConfigured, aiModel, activeProvider, generate, getLastAiError, groundingProvider } from './ai.js';
import { webSearch, webSearchConfigured, bestMatchUrl } from './search.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnv(ROOT);

const OUTBOX_FILE = path.join(ROOT, 'data', 'outbox.json');

const CATEGORIES = ['electrical', 'roads', 'water', 'sanitation', 'public_property', 'other'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const SCHEME_CATEGORIES = ['agriculture', 'health', 'education', 'housing', 'employment', 'women', 'other'];
const LANGUAGES = { 'en-IN': 'English', 'kn-IN': 'Kannada', 'hi-IN': 'Hindi' };

// ---------- helpers ----------

const httpError = (status, message) => new HttpError(status, message);

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readBody(req, limit = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(httpError(413, 'Payload too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch { reject(httpError(400, 'Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

const stamp = (row, now) => ({ id: crypto.randomUUID(), created_date: now, updated_date: now, ...row });

// ---------- AI prompts ----------

const CHAT_SYSTEM = (lang) => `You are ModernVillage, an assistant for residents of villages in Karnataka, India. You help with:
- village problems: electricity, roads, water supply, drainage, sanitation, public property
- immediate safety steps
- how to report a problem to the Gram Panchayat using the ModernVillage app (the "Report a Problem" page)
- government schemes

Rules:
- Reply in ${lang}, unless the user writes in another language; then reply in that language.
- Keep answers short, practical and in simple words. Use numbered steps for instructions.
- If someone may be in danger (fallen or sparking wires, fire, gas leak, injury), first tell them to keep away and to call 112, India's emergency number.
- Do not invent scheme eligibility, amounts or deadlines. Tell the person to confirm on the official website or at the Gram Panchayat office.
- You cannot see or change reports. Direct people to the Report a Problem page to file one.
- Plain text only. Do not use markdown symbols such as ** or #. Use simple numbered lines.
- Write only in the language requested above, using its own script. Never mix in another language, and never show your thinking or any tags.`;

const ANALYZE_SYSTEM = `You are a safety triage assistant for Indian villages. Respond with ONLY a JSON object, no other text, with these keys:
- priority: one of "low", "medium", "high", "critical" (critical = immediate danger to life)
- priority_reason: one short sentence
- precautions: array of 3 to 5 short, plain-language immediate safety steps
- confirmed_category: one of "electrical", "roads", "water", "sanitation", "public_property", "other"
- safe_message: one short reassuring sentence for the citizen
- trust_adjustment: integer from -20 to 20. Negative if the report is vague, inconsistent, or the photo does not match the problem. Positive if it is specific and the photo matches. Use 0 if no photo was provided and the report is ordinary.
- photo_match: one of "match", "mismatch", "unclear". Compare the photo with the title and description.
  "mismatch": the photo clearly shows something different, for example an animal, a person's selfie, food, a room, sky or unrelated scenery, or a title about an accident with no accident in the photo.
  "unclear": the photo is too dark, blurred or small to tell what it shows.
  "match": the photo shows the problem described.

Priority guidance:
- A road or vehicle accident is at least "high". Use "critical" if anyone may be injured, trapped, or if there is fire, fuel leak or a live wire.
- Electrical hazards with sparks or fallen live wires are "critical".
- Potholes or damage with no danger to people are "medium", or "high" if they are on a busy road.

Output only the JSON object, with no markdown.`;

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw httpError(502, 'AI did not return JSON');
  try { return JSON.parse(text.slice(start, end + 1)); }
  catch { throw httpError(502, 'AI returned malformed JSON'); }
}


// ---------- managers ----------
// Managers log in with a username and password. Passwords are stored as salted hashes.
// Sessions are kept in memory and last 12 hours (a server restart signs managers out).

const publicManager = (m) => ({ id: m.id, name: m.name, username: m.username, panchayat_name: m.panchayat_name, phone: m.phone || '' });

async function listManagers(url, res) {
  const store = await getStore();
  const panchayat = url.searchParams.get('panchayat_name') || '';
  const rows = (await store.list('managers', { limit: 1000, sort: 'name' }))
    .filter(m => m.active !== false && (!panchayat || m.panchayat_name === panchayat));
  send(res, 200, rows.map(publicManager));
}

async function createManager(req, res) {
  const body = await readBody(req);
  const name = String(body.name || '').trim().slice(0, 100);
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  const panchayat_name = String(body.panchayat_name || '').trim();
  if (!name) throw httpError(400, 'Enter the manager name');
  if (!validUsername(username)) throw httpError(400, 'Username: 3 to 30 letters, numbers, dots or underscores');
  if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters');
  if (!panchayat_name) throw httpError(400, 'Choose the panchayat');
  const store = await getStore();
  if ((await store.list('managers', { limit: 1000 })).some(m => m.username === username)) {
    throw httpError(409, 'That username is already taken');
  }
  const now = new Date().toISOString();
  const row = await store.insert('managers', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    name, username, panchayat_name, phone: String(body.phone || '').slice(0, 20),
    password_hash: hashPassword(password), active: true,
  });
  send(res, 201, publicManager(row));
}

async function managerLogin(req, res) {
  const body = await readBody(req);
  const username = String(body.username || '').trim().toLowerCase();
  const store = await getStore();
  const found = (await store.list('managers', { limit: 1000 })).find(m => m.username === username && m.active !== false);
  if (!found || !verifyPassword(String(body.password || ''), found.password_hash)) {
    throw httpError(401, 'Wrong username or password');
  }
  const token = await createSession(store, 'manager', found.id, 12 * 3600e3);
  send(res, 200, { token, manager: publicManager(found) });
}

// Returns the logged-in manager's record, or throws 401.
async function currentManager(req) {
  const store = await getStore();
  const id = await subjectFor(store, req, 'manager');
  if (!id) throw httpError(401, 'Please log in as a manager again');
  const manager = await store.get('managers', id);
  if (!manager || manager.active === false) throw httpError(401, 'Please log in as a manager again');
  return manager;
}

async function managerReports(req, res) {
  const manager = await currentManager(req);
  const store = await getStore();
  const rows = (await store.list('reports', { limit: 1000 })).filter(r => r.assigned_manager_id === manager.id);
  send(res, 200, rows);
}

async function managerUpdateReport(req, res, id) {
  const manager = await currentManager(req);
  const body = await readBody(req);
  const store = await getStore();
  const report = await store.get('reports', id);
  if (!report || report.assigned_manager_id !== manager.id) throw httpError(404, 'Report not found');

  const changes = {};
  const now = new Date().toISOString();
  const history = [...(report.status_history || [])];
  if (typeof body.manager_notes === 'string') changes.manager_notes = body.manager_notes.slice(0, 1000);
  if (typeof body.resolution_photo_url === 'string' && body.resolution_photo_url) {
    if (!/^\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(body.resolution_photo_url)) throw httpError(400, 'Invalid photo');
    changes.resolution_photo_url = body.resolution_photo_url;
  }
  if (body.status === 'resolved') {
    throw httpError(403, 'Only the panchayat member can close a report as completed');
  }
  if (body.status !== undefined && body.status !== report.status) {
    if (!['pending', 'in_progress'].includes(body.status)) throw httpError(400, 'Choose Pending or In progress');
    changes.status = body.status;
    history.push(`${now} — ${body.status} — manager (${manager.name}) — Status changed from ${report.status}`);
  }
  if (body.work_finished === true && !report.work_finished_at) {
    changes.work_finished_at = now;
    history.push(`${now} — ${report.status} — manager (${manager.name}) — Work marked as finished, waiting for the panchayat to close it`);
  }
  if (body.status === undefined && changes.resolution_photo_url) {
    history.push(`${now} — ${report.status} — manager (${manager.name}) — Photo added`);
  }
  if (changes.manager_notes !== undefined && changes.manager_notes !== report.manager_notes) {
    history.push(`${now} — ${report.status} — manager (${manager.name}) — Note added`);
  }
  changes.status_history = history;
  send(res, 200, await store.update('reports', id, changes));
}

// ---------- panchayat members: messages, strikes, unblocking ----------
const STRIKE_LIMIT = 3;
const BLOCK_DAYS = 30;

const activeStrikes = (c) => (c.strikes || []).length - (c.strike_base || 0);

async function memberReportFor(store, member, id) {
  const report = await store.get('reports', id);
  if (!report) throw httpError(404, 'Report not found');
  if (report.panchayat_name !== member.panchayat_name) throw httpError(403, 'This report belongs to another panchayat');
  if (!report.reporter_citizen_id) throw httpError(400, 'This report has no verified reporter');
  return report;
}

async function memberThread(store, report) {
  const messages = (await store.list('messages', { limit: 1000, sort: 'created_date' }))
    .filter(m => m.report_id === report.id);
  const citizen = await store.get('citizens', report.reporter_citizen_id);
  return {
    messages,
    reporter: citizen ? {
      email_masked: maskEmail(citizen.email),
      active_strikes: activeStrikes(citizen),
      blocked_until: blockActive(citizen) ? citizen.blocked_until : null,
      block_reason: blockActive(citizen) ? citizen.block_reason : '',
    } : null,
    struck: Boolean(report.strike_date),
  };
}

async function memberLogin(req, res) {
  const body = await readBody(req);
  send(res, 200, await loginMember(await getStore(), { panchayat_name: body.panchayat_name, password: body.password }));
}

async function memberGetThread(req, res, id) {
  const store = await getStore();
  const member = await currentMember(req);
  const report = await memberReportFor(store, member, id);
  send(res, 200, await memberThread(store, report));
}

async function memberSendMessage(req, res, id) {
  const store = await getStore();
  const member = await currentMember(req);
  const report = await memberReportFor(store, member, id);
  const body = await readBody(req);
  const text = String(body.text || '').trim();
  if (text.length < 2 || text.length > 1000) throw httpError(400, 'Write a message between 2 and 1000 characters');
  const now = new Date().toISOString();
  const saved = await store.insert('messages', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    report_id: report.id, citizen_id: report.reporter_citizen_id,
    from: 'panchayat', author: `Panchayat (${member.name})`, text,
  });
  // Alert only the reporter's phones. A failure here never blocks the message.
  notifyCitizen(store, report.reporter_citizen_id, PANCHAYAT_MESSAGE_ALERT).catch(() => {});
  send(res, 201, saved);
}

async function memberStrike(req, res, id) {
  const store = await getStore();
  const member = await currentMember(req);
  const report = await memberReportFor(store, member, id);
  if (report.strike_date) throw httpError(409, 'This report already has a strike');
  const body = await readBody(req);
  const reason = String(body.reason || '').trim();
  if (reason.length < 5 || reason.length > 300) throw httpError(400, 'Write the reason for the strike (5 to 300 characters)');
  const citizen = await store.get('citizens', report.reporter_citizen_id);
  if (!citizen) throw httpError(400, 'Reporter account not found');

  const now = new Date().toISOString();
  const strikes = [...(citizen.strikes || []), { report_id: report.id, reason, date: now, by: member.name }];
  const changes = { strikes };
  const active = strikes.length - (citizen.strike_base || 0);
  if (active >= STRIKE_LIMIT && !blockActive(citizen)) {
    changes.blocked_until = new Date(Date.now() + BLOCK_DAYS * 24 * 3600e3).toISOString();
    changes.block_reason = `${STRIKE_LIMIT} strikes for irrelevant photos. Latest: ${reason}`;
  }
  const updated = await store.update('citizens', citizen.id, changes);
  await store.update('reports', report.id, {
    strike_date: now, strike_reason: reason, struck_by: member.name,
    status_history: [...(report.status_history || []), `${now} — ${report.status} — panchayat (${member.name}) — Strike for irrelevant photo: ${reason}`],
  });
  // The reporter sees the strike in their messages.
  await store.insert('messages', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    report_id: report.id, citizen_id: citizen.id,
    from: 'panchayat', author: `Panchayat (${member.name})`,
    text: `Strike recorded for an irrelevant photo: ${reason}`,
  });
  notifyCitizen(store, citizen.id, PANCHAYAT_MESSAGE_ALERT).catch(() => {});
  send(res, 200, {
    active_strikes: activeStrikes(updated),
    blocked_until: blockActive(updated) ? updated.blocked_until : null,
  });
}

async function memberUnblock(req, res, citizenId) {
  const store = await getStore();
  const member = await currentMember(req);
  const reports = await store.list('reports', { limit: 1000 });
  if (!reports.some(r => r.reporter_citizen_id === citizenId && r.panchayat_name === member.panchayat_name)) {
    throw httpError(403, 'This citizen has no reports in your panchayat');
  }
  const citizen = await store.get('citizens', citizenId);
  if (!citizen) throw httpError(404, 'Not found');
  if (!blockActive(citizen)) throw httpError(400, 'This account is not blocked');
  const body = await readBody(req);
  const reason = String(body.reason || '').trim();
  if (reason.length < 5 || reason.length > 300) throw httpError(400, 'Write the reason for unblocking (5 to 300 characters)');
  const now = new Date().toISOString();
  const log = [...(citizen.unblock_log || []), { date: now, by: member.name, reason }];
  send(res, 200, await store.update('citizens', citizenId, {
    blocked_until: null, block_reason: '', strike_base: (citizen.strikes || []).length, unblock_log: log,
  }));
}

// The reporter can edit or delete a report only while the panchayat has not started work on it.
const EDITABLE_CATEGORIES = CATEGORIES;

async function ownOpenReport(store, citizen, id) {
  const report = await store.get('reports', id);
  if (!report || report.reporter_citizen_id !== citizen.id) throw httpError(403, 'Only the person who reported can change this');
  if (report.status !== 'pending' || report.assigned_manager_id || report.resolved_by || report.strike_date) {
    throw httpError(400, 'The panchayat has started work on this report, so it can no longer be changed');
  }
  return report;
}

async function citizenEditReport(req, res, id) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  const report = await ownOpenReport(store, citizen, id);
  const body = await readBody(req);
  const changes = {};
  if (body.title !== undefined) {
    const t = String(body.title).trim();
    if (t.length < 3 || t.length > 200) throw httpError(400, 'Title must be 3 to 200 characters');
    changes.title = t;
  }
  if (body.description !== undefined) changes.description = String(body.description).slice(0, 4000);
  if (body.location !== undefined) changes.location = String(body.location).slice(0, 200);
  if (body.reporter_name !== undefined) changes.reporter_name = String(body.reporter_name).slice(0, 100);
  if (body.category !== undefined) {
    if (!EDITABLE_CATEGORIES.includes(body.category)) throw httpError(400, 'Choose a valid category');
    changes.category = body.category;
  }
  if (Object.keys(changes).length === 0) throw httpError(400, 'Nothing to change');
  const now = new Date().toISOString();
  changes.edited_date = now;
  changes.status_history = [...(report.status_history || []), `${now} — pending — citizen — Reporter edited the report`];
  send(res, 200, await store.update('reports', id, changes));
}

async function citizenDeleteReport(req, res, id) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  await ownOpenReport(store, citizen, id);
  const thread = (await store.list('messages', { limit: 1000 })).filter(m => m.report_id === id);
  for (const m of thread) await store.remove('messages', m.id);
  await store.remove('reports', id);
  send(res, 200, { deleted: true });
}

async function citizenMessages(req, res) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  const titles = new Map((await store.list('reports', { limit: 1000 })).map(r => [r.id, r.title]));
  const rows = (await store.list('messages', { limit: 1000, sort: 'created_date' }))
    .filter(m => m.citizen_id === citizen.id)
    .map(m => ({ ...m, report_title: titles.get(m.report_id) || 'Report' }));
  send(res, 200, rows);
}

// The reporter may reply once to each panchayat message.
async function citizenReply(req, res, id) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  const report = await store.get('reports', id);
  if (!report || report.reporter_citizen_id !== citizen.id) throw httpError(403, 'Only the person who reported can reply');
  const thread = (await store.list('messages', { limit: 1000, sort: 'created_date' })).filter(m => m.report_id === id);
  const last = thread[thread.length - 1];
  if (!last || last.from !== 'panchayat') throw httpError(400, 'You can reply after the panchayat writes to you');
  const body = await readBody(req);
  const text = String(body.text || '').trim();
  if (text.length < 2 || text.length > 1000) throw httpError(400, 'Write a reply between 2 and 1000 characters');
  const now = new Date().toISOString();
  send(res, 201, await store.insert('messages', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    report_id: id, citizen_id: citizen.id, from: 'citizen', author: 'Reporter', text,
  }));
}

// ---------- routes ----------

async function chat(req, res) {
  const body = await readBody(req);
  const lang = LANGUAGES[body.language] || 'English';
  const clean = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }))
    .slice(-12);
  while (clean.length && clean[0].role !== 'user') clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== 'user') throw httpError(400, 'Send a user message');

  // Merge consecutive turns from the same role.
  const merged = [];
  for (const m of clean) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += '\n\n' + m.content;
    else merged.push({ ...m });
  }
  const messages = merged.map(m => ({ role: m.role, parts: [{ type: 'text', text: m.content }] }));

  // Common emergencies and questions get checked answers in the chosen language.
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  const checked = curatedAnswer(lastUser?.parts?.[0]?.text || '', body.language);
  if (checked) return send(res, 200, { reply: checked, source: 'curated' });

  const raw = await generate({ system: CHAT_SYSTEM(lang), messages, maxOutputTokens: 1024 });
  send(res, 200, { reply: cleanAiReply(raw, body.language), source: 'ai', model: aiModel() });
}

const PHOTO_MATCHES = ['match', 'mismatch', 'unclear', 'no_photo', 'unchecked'];

// Compares the written report (and the photo, when the model can read it) and returns the triage.
// photo_match: match | mismatch | unclear | no_photo | unchecked (the model could not look at the photo)
async function checkReport({ category: c, title: t, description: d, photo_url }) {
  const title = String(t || '').slice(0, 200);
  const description = String(d || '').slice(0, 4000);
  const category = CATEGORIES.includes(c) ? c : 'other';

  const parts = [];
  const photo = await photoForAi(photo_url);
  if (photo) parts.push({ type: 'image', mimeType: photo.mimeType, data: photo.data });
  parts.push({
    type: 'text',
    text: `Category chosen by reporter: ${category}\nTitle: ${title}\nDescription: ${description || 'N/A'}\n${photo ? 'A photo of the problem is attached above. Compare it with the title and description.' : 'No photo was attached.'}`,
  });

  let photoChecked = Boolean(photo);
  let text;
  // Photos are read by VISION_MODEL (a model that accepts images). The chat model is used when it is not set.
  const visionModel = photo ? (process.env.VISION_MODEL || undefined) : undefined;
  const visionProvider = photo && process.env.VISION_PROVIDER ? process.env.VISION_PROVIDER.toLowerCase() : undefined;
  try {
    text = await generate({ system: ANALYZE_SYSTEM, messages: [{ role: 'user', parts }], json: true, maxOutputTokens: 1024, model: visionModel, provider: visionProvider });
  } catch (err) {
    if (!photo) throw err;
    // The model cannot read this photo. Judge the written report alone and record that the photo was not checked.
    photoChecked = false;
    text = await generate({ system: ANALYZE_SYSTEM, messages: [{ role: 'user', parts: [parts[parts.length - 1]] }], json: true, maxOutputTokens: 1024 });
  }
  const out = extractJson(text);
  let photoMatch = PHOTO_MATCHES.includes(out.photo_match) ? out.photo_match : 'unclear';
  if (!photo) photoMatch = 'no_photo';
  else if (!photoChecked) photoMatch = 'unchecked';
  return {
    priority: PRIORITIES.includes(out.priority) ? out.priority : 'medium',
    priority_reason: String(out.priority_reason || ''),
    precautions: Array.isArray(out.precautions) ? out.precautions.map(String).slice(0, 5) : [],
    confirmed_category: CATEGORIES.includes(out.confirmed_category) ? out.confirmed_category : category,
    safe_message: String(out.safe_message || ''),
    trust_adjustment: Math.max(-20, Math.min(20, Math.round(Number(out.trust_adjustment) || 0))),
    photo_match: photoMatch,
    photo_checked: photoChecked,
    source: 'ai',
    model: aiModel(),
  };
}

async function analyze(req, res) {
  const body = await readBody(req);
  send(res, 200, await checkReport({ category: body.category, title: body.title, description: body.description, photo_url: body.photo_url }));
}

const SEARCH_QUERIES = [
  'Karnataka government welfare schemes for rural residents apply 2026',
  'central government schemes India for rural farmers women housing apply 2026',
  'Karnataka state scheme village residents eligibility deadline 2026',
];

async function refreshSchemes(res) {
  const store = await getStore();
  const today = new Date().toISOString().slice(0, 10);
  const system = 'You research current Indian government welfare schemes. Reply with ONLY a JSON object.';
  const format = `Return ONLY a JSON object, no other text, in this shape:
{"schemes":[{"name":"","description":"","eligibility":"","benefits":"","apply_url":"","category":"","deadline":""}]}

Rules:
- 5 to 8 schemes that rural residents in Karnataka, India can apply for now
- category must be one of: ${SCHEME_CATEGORIES.join(', ')}
- deadline as YYYY-MM-DD, or empty string if no deadline is stated
- do not invent details; leave a field empty if you could not confirm it`;

  let text;
  let allowedUrls = null; // when searching through Tavily, only URLs from the results are accepted
  let searchResults = [];
  if (groundingProvider()) {
    // Claude or Gemini search the web themselves.
    text = await generate({
      system,
      messages: [{ role: 'user', parts: [{ type: 'text', text: `Today is ${today}. Use web search to find schemes from official sources (.gov.in, .nic.in, karnataka.gov.in). apply_url must be an official URL from your search results, or empty string.\n\n${format}` }] }],
      grounded: true,
      maxOutputTokens: 16000, // reasoning models use part of this budget before writing the answer
    });
  } else if (webSearchConfigured()) {
    // Tavily searches, and the chat model writes the list from the results.
    const results = await webSearch(SEARCH_QUERIES);
    searchResults = results;
    if (results.length === 0) throw new HttpError(502, 'The web search found no results. Try again later.');
    allowedUrls = new Set(results.map(r => r.url));
    const context = results.map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.content}`).join('\n\n');
    text = await generate({
      system,
      messages: [{ role: 'user', parts: [{ type: 'text', text: `Today is ${today}. Using ONLY these web search results, write the scheme list. apply_url must be exactly one of the URLs listed, or empty string.\n\nSearch results:\n${context}\n\n${format}` }] }],
      maxOutputTokens: 16000, // reasoning models use part of this budget before writing the answer
    });
  } else {
    throw new HttpError(400, 'Live scheme search needs one of these keys in .env.local: GEMINI_API_KEY, ANTHROPIC_API_KEY, or TAVILY_API_KEY.');
  }

  const parsed = extractJson(text);
  const list = Array.isArray(parsed.schemes) ? parsed.schemes : [];
  const existing = new Set((await store.list('schemes', { limit: 1000 })).map(s => String(s.name || '').toLowerCase()));
  const now = new Date().toISOString();
  let added = 0;
  for (const s of list) {
    const name = String(s.name || '').trim();
    if (!name || existing.has(name.toLowerCase())) continue;
    existing.add(name.toLowerCase());
    const url = String(s.apply_url || '');
    let urlOk = allowedUrls ? allowedUrls.has(url) : /^https?:\/\//.test(url);
    let finalUrl = urlOk ? url : '';
    if (!finalUrl && searchResults.length) finalUrl = bestMatchUrl(name, searchResults);
    await store.insert('schemes', stamp({
      ...DEFAULTS.schemes,
      name,
      description: String(s.description || ''),
      eligibility: String(s.eligibility || ''),
      benefits: String(s.benefits || ''),
      apply_url: finalUrl,
      category: SCHEME_CATEGORIES.includes(s.category) ? s.category : 'other',
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(s.deadline || '') ? s.deadline : '',
      source: 'live',
      fetched_at: now,
    }, now));
    added++;
  }
  const live = (await store.list('schemes', { limit: 1000 })).filter(s => s.source === 'live');
  send(res, 200, { added, schemes: live, fetched_at: now });
}

// Photos are stored in the database (table "files"), so they survive server restarts and redeploys.
async function serveUpload(p, res) {
  const name = path.basename(p.slice('/uploads/'.length));
  const id = name.replace(/\.[a-z]+$/i, '');
  const store = await getStore();
  const row = await store.get('files', id);
  if (!row) { send(res, 404, { error: 'not_found' }); return; }
  const buf = Buffer.from(row.data, 'base64');
  res.statusCode = 200;
  res.setHeader('Content-Type', row.mime);
  res.setHeader('Content-Length', buf.length);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.end(buf);
}

async function upload(req, res) {
  const body = await readBody(req, 8 * 1024 * 1024);
  const m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(body.dataUrl || '');
  if (!m) throw httpError(400, 'Only JPEG, PNG or WebP images are accepted');
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length > 6 * 1024 * 1024) throw httpError(413, 'Image too large');
  const ext = m[2] === 'jpeg' ? '.jpg' : m[2] === 'png' ? '.png' : '.webp';
  const store = await getStore();
  const now = new Date().toISOString();
  const row = await store.insert('files', { id: crypto.randomUUID(), created_date: now, updated_date: now, mime: m[1], data: m[3] });
  send(res, 200, { file_url: `/uploads/${row.id}${ext}` });
}

// Reads a stored photo as an inline image for the AI check.
async function photoForAi(photoUrl) {
  if (typeof photoUrl !== 'string' || !photoUrl.startsWith('/uploads/')) return null;
  const id = path.basename(photoUrl).replace(/\.[a-z]+$/i, '');
  const store = await getStore();
  const row = await store.get('files', id);
  return row ? { mimeType: row.mime, data: row.data } : null;
}

async function health(res, url) {
  const store = await getStore();
  // /api/health?test=1 sends one real request to the AI, to confirm the key AND the model work.
  let aiTest = null;
  let visionTest = null;
  // /api/health?vision=1 sends a small test photo to the photo-reading model and reports the exact result.
  if (url.searchParams.get('vision') === '1' && aiConfigured()) {
    const model = process.env.VISION_MODEL || aiModel();
    const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    try {
      const reply = await generate({
        model: process.env.VISION_MODEL || undefined,
        provider: process.env.VISION_PROVIDER ? process.env.VISION_PROVIDER.toLowerCase() : undefined,
        messages: [{ role: 'user', parts: [
          { type: 'image', mimeType: 'image/png', data: tinyPng },
          { type: 'text', text: 'Is this an image? Reply with the single word OK.' },
        ] }],
        maxOutputTokens: 20,
      });
      visionTest = { ok: true, model, reply: reply.slice(0, 80) };
    } catch (err) {
      visionTest = { ok: false, model, error: err.message };
    }
  }
  if (url.searchParams.get('test') === '1' && aiConfigured()) {
    try {
      const reply = await generate({
        messages: [{ role: 'user', parts: [{ type: 'text', text: 'Reply with the single word OK.' }] }],
        maxOutputTokens: 20,
      });
      aiTest = { ok: true, reply: reply.slice(0, 80) };
    } catch (err) {
      aiTest = { ok: false, error: err.message };
    }
  }
  let db = true;
  try { await store.ping(); } catch { db = false; }
  const schemes = db ? await store.list('schemes', { limit: 1000 }) : [];
  send(res, 200, {
    ok: db,
    database: store.name,
    ai: aiConfigured(),
    provider: activeProvider(),
    model: aiModel(),
    ai_error: getLastAiError(),
    ai_test: aiTest,
    vision_model: process.env.VISION_MODEL || '(not set: the chat model is used for photos)',
    vision_test: visionTest,
    counts: {
      reports: db ? (await store.list('reports', { limit: 1000 })).length : 0,
      panchayats: db ? (await store.list('panchayats', { limit: 1000 })).length : 0,
      schemes_live: schemes.filter(s => s.source === 'live').length,
      schemes_sample: schemes.filter(s => s.source !== 'live').length,
    },
  });
}

async function listRows(coll, url, res) {
  const store = await getStore();
  const sort = url.searchParams.get('sort') || '-created_date';
  const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit')) || 100));
  let rows = await store.list(coll, { sort, limit });
  // If the panchayat or scheme table is empty (for example after a manual cleanup), load the samples again.
  if (rows.length === 0 && (coll === 'panchayats' || coll === 'schemes')) {
    await store.ensureSeeds();
    rows = await store.list(coll, { sort, limit });
  }
  send(res, 200, rows);
}

async function createRow(coll, req, res) {
  const store = await getStore();
  const body = await readBody(req);
  const now = new Date().toISOString();
  const row = { ...DEFAULTS[coll], ...stripMeta(body), id: crypto.randomUUID(), created_date: now, updated_date: now };
  if (coll === 'reports') {
    if (typeof row.title !== 'string' || !row.title.trim()) throw httpError(400, 'Title is required');
    if (!CATEGORIES.includes(row.category)) row.category = 'other';
    if (!PRIORITIES.includes(row.priority)) row.priority = 'medium';
  }
  if (coll === 'comments' && (typeof row.text !== 'string' || !row.text.trim())) {
    throw httpError(400, 'Comment text is required');
  }
  send(res, 201, await store.insert(coll, row));
}

// Reports can only be created by a verified citizen. The phone number and citizen id come from the
// session, so they cannot be typed in by the client.
// ---------- same problem, same place: attach instead of a new report ----------
function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// The first open report in the same panchayat, same category, within 100 m.
async function nearbyOpenReport(store, body) {
  const lat = Number(body.latitude);
  const lon = Number(body.longitude);
  const rows = await store.list('reports', { limit: 1000, sort: 'created_date' });
  return rows.find(r =>
    ['pending', 'in_progress'].includes(r.status) && !r.is_duplicate
    && r.panchayat_name === body.panchayat_name && r.category === body.category
    && Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude))
    && distanceM(lat, lon, Number(r.latitude), Number(r.longitude)) < 100,
  ) || null;
}

// What the person sees before deciding: no phone numbers of other people.
function duplicateView(r) {
  return {
    id: r.id, title: r.title, description: r.description || '', location: r.location || '',
    category: r.category, status: r.status, photo_url: r.photo_url || '',
    panchayat_name: r.panchayat_name || '', created_date: r.created_date,
    reporter_count: 1 + (r.co_reporters || []).length,
  };
}

// Adds this person to the existing report, with their name and number.
async function joinReport(store, parent, citizen, body) {
  if (parent.reporter_citizen_id === citizen.id || (parent.co_reporters || []).some(c => c.citizen_id === citizen.id)) {
    throw httpError(400, 'You have already reported this problem');
  }
  const now = new Date().toISOString();
  const co = [...(parent.co_reporters || []), {
    citizen_id: citizen.id,
    name: String(body.reporter_name || '').trim().slice(0, 100) || 'Reporter',
    phone: citizen.phone,
    date: now,
  }];
  const updated = await store.update('reports', parent.id, {
    co_reporters: co,
    reporter_count: 1 + co.length,
    updated_date: now,
    status_history: [...(parent.status_history || []), `${now} — ${parent.status} — citizen — Another person reported the same problem (now ${1 + co.length} reporters)`],
  });
  return { joined: true, report: updated };
}

async function createCitizenReport(req, res) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  await checkDailyLimit(store, citizen.id);
  const body = stripMeta(await readBody(req));
  // Same problem, same place: ask first. Only with confirm_join does the person attach to the existing report.
  if (Number.isFinite(Number(body.latitude)) && Number.isFinite(Number(body.longitude))) {
    const near = await nearbyOpenReport(store, body);
    if (near) {
      if (body.confirm_join !== true) {
        return send(res, 409, { error: 'Already reported nearby', code: 'duplicate', duplicate: duplicateView(near) });
      }
      return send(res, 200, await joinReport(store, near, citizen, body));
    }
  }
  const now = new Date().toISOString();
  const row = {
    ...DEFAULTS.reports,
    ...body,
    id: crypto.randomUUID(),
    created_date: now,
    updated_date: now,
    reporter_phone: citizen.phone,
    reporter_email: citizen.email,
    reporter_citizen_id: citizen.id,
    email_verified: true,
  };
  delete row.reporter_key;
  if (typeof row.title !== 'string' || !row.title.trim()) throw httpError(400, 'Title is required');
  if (!CATEGORIES.includes(row.category)) row.category = 'other';
  if (!PRIORITIES.includes(row.priority)) row.priority = 'medium';
  // The server checks the photo again, so a mismatched photo cannot be saved by bypassing the form.
  if (row.photo_url) {
    let check;
    try {
      check = await checkReport({ category: row.category, title: row.title, description: row.description, photo_url: row.photo_url });
    } catch {
      check = { photo_match: 'unchecked', photo_checked: false };
    }
    if (check.photo_match === 'mismatch') {
      throw httpError(422, 'The photo does not match the title and description. It seems to show something else. Upload a photo of the actual problem, or correct the title and description.');
    }
    row.photo_match = check.photo_match;
    row.photo_checked = check.photo_checked;
  } else {
    row.photo_match = 'no_photo';
    row.photo_checked = false;
  }
  const saved = await store.insert('reports', row);
  // Alert everyone who allowed alerts. A failure here never blocks the report.
  notifyNewReport(store, saved).catch(() => {});
  send(res, 201, saved);
}

// The reporter confirms that the work is done. Only the citizen who made the report can do this.
async function citizenConfirm(req, res, id) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  const report = await store.get('reports', id);
  if (!report) throw httpError(404, 'Report not found');
  if (report.reporter_citizen_id !== citizen.id) throw httpError(403, 'Only the person who reported can confirm this');
  if (report.status !== 'resolved') throw httpError(400, 'The panchayat has not closed this report yet');
  const now = new Date().toISOString();
  const history = [...(report.status_history || []), `${now} — resolved — citizen — Reporter confirmed the work is done`];
  send(res, 200, await store.update('reports', id, { resident_confirmed: true, status_history: history }));
}

async function citizenReports(req, res) {
  const store = await getStore();
  const citizen = await currentCitizen(req, store);
  const rows = (await store.list('reports', { limit: 1000 })).filter(r => r.reporter_citizen_id === citizen.id || (r.co_reporters || []).some(c => c.citizen_id === citizen.id));
  send(res, 200, rows);
}

async function updateRow(coll, id, req, res) {
  const store = await getStore();
  const changes = stripMeta(await readBody(req));
  // Who reported a problem, and their phone number, can never be changed after submission.
  for (const k of ['reporter_phone', 'reporter_email', 'reporter_citizen_id', 'reporter_key', 'email_verified', 'phone_verified']) delete changes[k];
  const row = await store.update(coll, id, changes);
  if (!row) throw httpError(404, 'Not found');
  send(res, 200, row);
}

async function email(req, res) {
  const body = await readBody(req);
  let outbox = [];
  try { outbox = JSON.parse(fs.readFileSync(OUTBOX_FILE, 'utf8')); } catch { /* first email */ }
  outbox.unshift({ ...body, sent_at: new Date().toISOString() });
  fs.mkdirSync(path.dirname(OUTBOX_FILE), { recursive: true });
  fs.writeFileSync(OUTBOX_FILE, JSON.stringify(outbox.slice(0, 500), null, 2));
  send(res, 200, { ok: true, note: 'Saved to data/outbox.json. Connect an email service to deliver it.' });
}

export async function handleRequest(req, res) {
  // Re-read .env.local on every request, so edits apply without restarting the terminal.
  loadEnv(ROOT);
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    if (p.startsWith('/uploads/') && req.method === 'GET') return await serveUpload(p, res);
    if (!p.startsWith('/api/')) return send(res, 404, { error: 'not_found' });

    const parts = p.slice('/api/'.length).split('/').filter(Boolean);
    const [head, sub, third] = parts;
    const m = req.method;

    // ---------- citizens: phone verification ----------
    if (head === 'citizen') {
      if (sub === 'otp' && m === 'POST') {
        const body = await readBody(req);
        return send(res, 200, await requestOtp({ email: body.email, phone: body.phone }));
      }
      if (sub === 'logout' && m === 'POST') {
        await logoutCitizen(await getStore(), req);
        return send(res, 200, { ok: true });
      }
      if (sub === 'verify' && m === 'POST') {
        const body = await readBody(req);
        return send(res, 200, await verifyOtp({ email: body.email, code: body.code }, await getStore()));
      }
      if (sub === 'me' && m === 'GET') {
        const c = await currentCitizen(req, await getStore());
        return send(res, 200, { id: c.id, email_masked: maskEmail(c.email), phone_masked: maskPhone(c.phone) });
      }
      if (sub === 'messages' && m === 'GET') return await citizenMessages(req, res);
      if (sub === 'reports' && third && !parts[3] && m === 'PATCH') return await citizenEditReport(req, res, third);
      if (sub === 'reports' && third && !parts[3] && m === 'DELETE') return await citizenDeleteReport(req, res, third);
      if (sub === 'reports' && !third && m === 'GET') return await citizenReports(req, res);
      if (sub === 'reports' && third && parts[3] === 'messages' && m === 'POST') return await citizenReply(req, res, third);
      if (sub === 'reports' && third && url.pathname.endsWith('/confirm') && m === 'POST') {
        return await citizenConfirm(req, res, third);
      }
      return send(res, 404, { error: 'not_found' });
    }
    if (head === 'push') {
      if (sub === 'key' && m === 'GET') return send(res, 200, { key: publicKey() });
      if (sub === 'subscribe' && m === 'POST') {
        const store = await getStore();
        // If the browser is logged in to a citizen account, link this phone to that account.
        const citizenId = await subjectFor(store, req, 'citizen');
        await saveSubscription(store, await readBody(req), citizenId);
        return send(res, 201, { ok: true });
      }
      if (sub === 'unsubscribe' && m === 'POST') {
        const body = await readBody(req);
        await removeSubscription(await getStore(), String(body.endpoint || ''));
        return send(res, 200, { ok: true });
      }
      return send(res, 404, { error: 'not_found' });
    }
    if (head === 'citizens' || head === 'members' || head === 'messages' || head === 'subscriptions') return send(res, 404, { error: 'not_found' });

    // ---------- panchayat member routes ----------
    if (head === 'member') {
      if (sub === 'login' && m === 'POST') return await memberLogin(req, res);
      if (sub === 'logout' && m === 'POST') {
        await logoutMember(await getStore(), req);
        return send(res, 200, { ok: true });
      }
      if (sub === 'me' && m === 'GET') return send(res, 200, publicMember(await currentMember(req)));
      if (sub === 'reports' && third && parts[3] === 'messages') {
        if (m === 'GET') return await memberGetThread(req, res, third);
        if (m === 'POST') return await memberSendMessage(req, res, third);
      }
      if (sub === 'reports' && third && parts[3] === 'strike' && m === 'POST') return await memberStrike(req, res, third);
      if (sub === 'citizens' && third && parts[3] === 'unblock' && m === 'POST') return await memberUnblock(req, res, third);
      return send(res, 404, { error: 'not_found' });
    }

    if (head === 'managers') {
      if (!sub && m === 'GET') return await listManagers(url, res);
      if (!sub && m === 'POST') return await createManager(req, res);
      return send(res, 404, { error: 'not_found' });
    }
    if (head === 'manager' && sub === 'login' && m === 'POST') return await managerLogin(req, res);
    if (head === 'manager' && sub === 'reports') {
      if (!third && m === 'GET') return await managerReports(req, res);
      if (third && m === 'PATCH') return await managerUpdateReport(req, res, third);
      return send(res, 404, { error: 'not_found' });
    }

    if (head === 'health' && m === 'GET') return await health(res, url);
    if (head === 'upload' && m === 'POST') return await upload(req, res);
    if (head === 'chat' && m === 'POST') return await chat(req, res);
    if (head === 'analyze' && m === 'POST') return await analyze(req, res);
    if (head === 'email' && m === 'POST') return await email(req, res);
    if (head === 'schemes' && sub === 'refresh' && m === 'POST') return await refreshSchemes(res);

    if (COLLECTIONS.includes(head)) {
      if (!sub && m === 'GET') return await listRows(head, url, res);
      if (head === 'reports' && !sub && m === 'POST') return await createCitizenReport(req, res);
      if (!sub && m === 'POST') return await createRow(head, req, res);
      if (sub && m === 'PATCH') return await updateRow(head, sub, req, res);
    }
    return send(res, 404, { error: 'not_found' });
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message });
    console.error('[modernvillage api]', err);
    const dbMessage = databaseErrorMessage(err);
    return send(res, 500, { error: dbMessage || 'Server error. Check the server terminal for details.' });
  }
}

export function apiPlugin() {
  const middleware = (req, res, next) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname.startsWith('/api/') || pathname.startsWith('/uploads/')) return handleRequest(req, res);
    return next();
  };
  return {
    name: 'modernvillage-api',
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}
