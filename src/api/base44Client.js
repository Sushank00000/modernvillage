// Client for the ModernVillage server (server/api.js). Same shape as the old Base44 SDK:
//   base44.entities.<Name>.list / filter / create / update / subscribe
//   base44.integrations.Core.<UploadFile | SendEmail | AnalyzeReport | Chat | RefreshSchemes>
// Live updates: subscribe() polls the server every few seconds and reports what changed.

import { analyzeLocal, chatLocal } from '@/lib/localAI';
import { compressImageToDataUrl } from '@/lib/imageUpload';
import { getCitizenToken } from '@/lib/citizenSession';

const memberToken = () => sessionStorage.getItem('member_token') || undefined;

const POLL_MS = 4000;

async function request(method, path, body, token) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, {
    method,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function makeEntity(name) {
  const coll = `${name.toLowerCase()}s`;
  const listeners = new Set();
  let timer = null;
  let known = null; // Map id -> row, from the last poll

  const emit = (event) => listeners.forEach(fn => { try { fn(event); } catch (e) { console.error(e); } });

  const poll = async () => {
    let rows;
    try { rows = await api.list('-created_date', 1000); } catch { return; }
    const next = new Map(rows.map(r => [r.id, r]));
    if (known) {
      for (const [id, row] of next) {
        const prev = known.get(id);
        if (!prev) emit({ type: 'create', data: row, id });
        else if (prev.updated_date !== row.updated_date) emit({ type: 'update', data: row, id });
      }
      for (const id of known.keys()) {
        if (!next.has(id)) emit({ type: 'delete', data: null, id });
      }
    }
    known = next;
  };

  const api = {
    async list(sort = '-created_date', limit = 100) {
      const qs = new URLSearchParams({ sort, limit: String(limit) });
      return request('GET', `/api/${coll}?${qs}`);
    },

    async filter(query = {}, sort = '-created_date', limit = 100) {
      const rows = await api.list(sort, 1000);
      const match = (row) => Object.entries(query).every(([key, cond]) => {
        if (cond && typeof cond === 'object' && Array.isArray(cond.$in)) return cond.$in.includes(row[key]);
        return row[key] === cond;
      });
      return rows.filter(match).slice(0, limit);
    },

    async create(data) {
      // Reports are sent with the verified citizen's session; the server records the phone number.
      const row = await request('POST', `/api/${coll}`, data, coll === 'reports' ? getCitizenToken() : undefined);
      if (known) known.set(row.id, row);
      emit({ type: 'create', data: row, id: row.id });
      return row;
    },

    async update(id, data) {
      const row = await request('PATCH', `/api/${coll}/${id}`, data);
      if (known) known.set(row.id, row);
      emit({ type: 'update', data: row, id });
      return row;
    },

    subscribe(callback) {
      listeners.add(callback);
      if (!timer) {
        poll();
        timer = setInterval(poll, POLL_MS);
      }
      return () => {
        listeners.delete(callback);
        if (listeners.size === 0 && timer) {
          clearInterval(timer);
          timer = null;
          known = null;
        }
      };
    },
  };
  return api;
}

const Report = makeEntity('Report');
const Panchayat = makeEntity('Panchayat');
const Comment = makeEntity('Comment');
const Scheme = makeEntity('Scheme');

export const base44 = {
  entities: { Report, Panchayat, Comment, Scheme },

  system: {
    health: () => request('GET', '/api/health'),
  },

  // Managers, assigned by the panchayat. Passwords are never sent back to the browser.
  citizen: {
    requestOtp: (email, phone) => request('POST', '/api/citizen/otp', { email, phone }),
    verify: (email, code) => request('POST', '/api/citizen/verify', { email, code }),
    reports: () => request('GET', '/api/citizen/reports', undefined, getCitizenToken()),
    confirm: (id) => request('POST', `/api/citizen/reports/${id}/confirm`, undefined, getCitizenToken()),
    messages: () => request('GET', '/api/citizen/messages', undefined, getCitizenToken()),
    reply: (id, text) => request('POST', `/api/citizen/reports/${id}/messages`, { text }, getCitizenToken()),
    logout: () => request('POST', '/api/citizen/logout', undefined, getCitizenToken()),
    editReport: (id, data) => request('PATCH', `/api/citizen/reports/${id}`, data, getCitizenToken()),
    deleteReport: (id) => request('DELETE', `/api/citizen/reports/${id}`, undefined, getCitizenToken()),
  },

  member: {
    login: (panchayat_name, password) => request('POST', '/api/member/login', { panchayat_name, password }),
    logout: () => request('POST', '/api/member/logout', undefined, memberToken()),
    thread: (id) => request('GET', `/api/member/reports/${id}/messages`, undefined, memberToken()),
    send: (id, text) => request('POST', `/api/member/reports/${id}/messages`, { text }, memberToken()),
    strike: (id, reason) => request('POST', `/api/member/reports/${id}/strike`, { reason }, memberToken()),
    unblock: (citizenId, reason) => request('POST', `/api/member/citizens/${citizenId}/unblock`, { reason }, memberToken()),
  },

  managers: {
    list: (panchayatName) => request('GET', `/api/managers?panchayat_name=${encodeURIComponent(panchayatName || '')}`),
    create: (data) => request('POST', '/api/managers', data),
  },

  manager: {
    login: (username, password) => request('POST', '/api/manager/login', { username, password }),
    reports: (token) => request('GET', '/api/manager/reports', undefined, token),
    update: (token, id, data) => request('PATCH', `/api/manager/reports/${id}`, data, token),
  },

  integrations: {
    Core: {
      async UploadFile({ file }) {
        const dataUrl = await compressImageToDataUrl(file);
        return request('POST', '/api/upload', { dataUrl });
      },

      async SendEmail(message) {
        return request('POST', '/api/email', message);
      },

      // AI triage of a report. Falls back to built-in rules when the AI is unavailable.
      // If the AI is unavailable (no key, busy, or an error), the report is still saved using the rules.
      async AnalyzeReport(input) {
        try {
          return await request('POST', '/api/analyze', input);
        } catch (err) {
          if (err.status === 400) throw err;
          return { ...analyzeLocal(input), source: 'local', ai_error: err.message };
        }
      },

      // Multi-turn chat. messages: [{ role: 'user'|'assistant', content }]
      async Chat({ messages, language }) {
        try {
          return await request('POST', '/api/chat', { messages, language });
        } catch (err) {
          if (err.status === 400) throw err;
          const last = [...messages].reverse().find(m => m.role === 'user');
          return { reply: chatLocal(last?.content || ''), source: 'local', ai_error: err.message };
        }
      },

      // Pulls current schemes from the web through Gemini. Throws if AI is not configured.
      async RefreshSchemes() {
        return request('POST', '/api/schemes/refresh');
      },
    },
  },
};
