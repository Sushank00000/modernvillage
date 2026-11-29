// AI provider switch.
// Chat: pick one with AI_PROVIDER=anthropic | gemini | openai | requesty in .env.local.
// If AI_PROVIDER is not set, the first provider with a key wins (anthropic, gemini, openai, requesty).
// Vision (photo checks): set VISION_PROVIDER and VISION_MODEL. When an image is sent and no
// explicit provider is passed, the vision provider and model are used instead of the chat ones.
// Each provider needs only its own key; the app code never changes.
import { HttpError } from './errors.js';

const KEY_VAR = {
  anthropic: 'ANTHROPIC_API_KEY',
  gemini: 'GEMINI_API_KEY',
  openai: 'OPENAI_API_KEY',
  requesty: 'REQUESTY_API_KEY',
};
const MODEL_VAR = {
  anthropic: 'ANTHROPIC_MODEL',
  gemini: 'GEMINI_MODEL',
  openai: 'OPENAI_MODEL',
  requesty: 'REQUESTY_MODEL',
};
const DEFAULT_MODEL = {
  anthropic: 'claude-haiku-5-5',
  gemini: 'gemini-3.8-flash',
  openai: 'gpt-4o-mini',
  requesty: 'google/gemma-4-31b-it',
};
const BASE_URL = {
  anthropic: 'https://api.anthropic.com',
  gemini: 'https://generativelanguage.googleapis.com',
  openai: 'https://api.openai.com',
  requesty: 'https://router.requesty.ai/v1',
};
const BUSY_MESSAGE = /high demand|overloaded|try again later|rate limit|temporarily unavailable|provider returned error|no endpoints|upstream|capacity/i;

// The most recent AI error, shown in the app so problems like a bad key are visible.
let lastAiError = null;
export function getLastAiError() { return lastAiError; }

export function activeProvider() {
  const requested = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (KEY_VAR[requested]) return requested;
  return Object.keys(KEY_VAR).find(p => process.env[KEY_VAR[p]]) || null;
}

export function aiConfigured() {
  const p = activeProvider();
  return Boolean(p && process.env[KEY_VAR[p]]);
}

export function aiModel(provider = activeProvider()) {
  return provider ? (process.env[MODEL_VAR[provider]] || DEFAULT_MODEL[provider]) : null;
}

// Vision (photo checks). Falls back to the chat provider when VISION_PROVIDER is not set.
export function visionProvider() {
  const requested = (process.env.VISION_PROVIDER || '').trim().toLowerCase();
  if (KEY_VAR[requested]) return requested;
  return activeProvider();
}

export function visionModel(provider = visionProvider()) {
  if (!provider) return null;
  return (process.env.VISION_MODEL || '').trim() || aiModel(provider);
}

// Live web search needs Claude or Gemini. If the chat uses another provider,
// a Claude or Gemini key is used for search only, when one is set.
export function groundingProvider() {
  const active = activeProvider();
  if (active === 'anthropic' || active === 'gemini') return active;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

/**
 * Canonical input: messages = [{ role: 'user' | 'assistant', parts: [...] }]
 *   parts: { type: 'text', text } | { type: 'image', mimeType, data (base64) }
 * Returns the model's text.
 *   json:     ask for JSON output
 *   grounded: use live web search (Gemini and Claude; not available with OpenAI or Requesty here)
 */
export async function generate(opts) {
  try {
    const text = await generateOnce(opts);
    lastAiError = null;
    return text;
  } catch (err) {
    lastAiError = err.message === 'no_llm'
      ? 'No AI key found. Set ANTHROPIC_API_KEY, GEMINI_API_KEY, OPENAI_API_KEY or REQUESTY_API_KEY in .env.local, then restart npm run dev.'
      : err.message;
    throw err;
  }
}

async function generateOnce({ system, messages, json = false, grounded = false, maxOutputTokens = 1024, model: modelOverride, provider: providerOverride }) {
  const hasImage = messages.some(m => m.parts.some(x => x.type === 'image'));
  const useVision = hasImage && !grounded && !providerOverride;

  const p = providerOverride
    || (grounded ? groundingProvider() : useVision ? visionProvider() : activeProvider());
  if (!p || !process.env[KEY_VAR[p]]) {
    if (grounded) throw new HttpError(400, 'Live scheme search needs a Gemini or Claude key. Add GEMINI_API_KEY (or ANTHROPIC_API_KEY) to .env.local; the chat can keep using Requesty.');
    throw new HttpError(503, 'no_llm');
  }

  const defaultModel = useVision ? visionModel(p) : aiModel(p);
  // A text-only fallback model may not accept images, so no fallback for vision requests.
  const fallback = (grounded || providerOverride || useVision) ? null : process.env.AI_FALLBACK_MODEL;
  const models = [modelOverride || defaultModel, fallback].filter(Boolean);
  const delays = [1500, 4000];
  let lastError = null;

  for (const model of models) {
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        return await callProvider(p, model, { system, messages, json, grounded, maxOutputTokens });
      } catch (err) {
        lastError = err;
        if (!err.busy) throw err; // bad key, bad request, unsupported feature: stop now
        if (attempt < delays.length) await new Promise(r => setTimeout(r, delays[attempt]));
      }
    }
  }
  throw lastError;
}

function fail(status, data, fallback) {
  const message = data?.error?.message || data?.error || fallback;
  const err = new HttpError(502, String(message));
  err.busy = status === 429 || status === 503 || status === 529 || BUSY_MESSAGE.test(String(message));
  return err;
}

// Every AI request has a time limit, so a slow provider can't leave the page waiting for minutes.
const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 25000;

async function postJson(url, headers, body) {
  let r;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      // Too slow: fail now instead of retrying for minutes.
      throw new HttpError(504, 'The AI service took too long to answer. Please try again in a minute.');
    }
    // The connection dropped (unstable network, VPN or antivirus). Treat it as temporary so it is retried.
    const network = new HttpError(502, 'Network connection to the AI provider was interrupted. Check the internet connection, VPN or antivirus HTTPS scanning, then try again.');
    network.busy = true;
    throw network;
  }
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

function callProvider(p, model, opts) {
  if (p === 'anthropic') return callAnthropic(model, opts);
  if (p === 'gemini') return callGemini(model, opts);
  // Requesty is OpenAI-compatible. REQUESTY_BASE_URL already ends in /v1, so only the path is added.
  if (p === 'requesty') {
    return callOpenAI(model, opts, {
      key: process.env.REQUESTY_API_KEY,
      base: (process.env.REQUESTY_BASE_URL || BASE_URL.requesty).replace(/\/$/, ''),
      path: '/chat/completions',
    });
  }
  return callOpenAI(model, opts, {
    key: process.env.OPENAI_API_KEY,
    base: (process.env.OPENAI_BASE_URL || BASE_URL.openai).replace(/\/$/, ''),
    path: '/v1/chat/completions',
  });
}

// ---------- Anthropic (Claude) ----------

async function callAnthropic(model, { system, messages, grounded, maxOutputTokens }) {
  const base = (process.env.ANTHROPIC_BASE_URL || BASE_URL.anthropic).replace(/\/$/, '');
  const toBlock = (part) => part.type === 'image'
    ? { type: 'image', source: { type: 'base64', media_type: part.mimeType, data: part.data } }
    : { type: 'text', text: part.text };
  let convo = messages.map(m => ({ role: m.role, content: m.parts.map(toBlock) }));

  for (let turn = 0; turn < 4; turn++) {
    const body = { model, max_tokens: maxOutputTokens, messages: convo };
    if (system) body.system = system;
    if (grounded) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
    const { ok, status, data } = await postJson(`${base}/v1/messages`, {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    }, body);
    if (!ok) throw fail(status, data, `AI request failed (${status})`);
    if (data.stop_reason === 'pause_turn') {
      convo = [...convo, { role: 'assistant', content: data.content }];
      continue;
    }
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (!text) throw fail(502, null, `AI returned no answer (${data.stop_reason || 'empty'})`);
    return text;
  }
  throw new HttpError(502, 'AI did not finish the answer');
}

// ---------- Google Gemini ----------

async function callGemini(model, { system, messages, json, grounded, maxOutputTokens }) {
  const base = (process.env.GEMINI_BASE_URL || BASE_URL.gemini).replace(/\/$/, '');
  const toPart = (part) => part.type === 'image'
    ? { inlineData: { mimeType: part.mimeType, data: part.data } }
    : { text: part.text };
  const body = {
    contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: m.parts.map(toPart) })),
    generationConfig: { maxOutputTokens, temperature: 0.4 },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (json) body.generationConfig.responseMimeType = 'application/json';
  if (grounded) body.tools = [{ google_search: {} }];

  const { ok, status, data } = await postJson(
    `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body,
  );
  if (!ok) throw fail(status, data, `AI request failed (${status})`);
  const cand = data.candidates?.[0];
  const text = (cand?.content?.parts || []).map(x => x.text || '').join('').trim();
  if (!text) throw fail(502, null, `AI returned no answer (${cand?.finishReason || data.promptFeedback?.blockReason || 'empty'})`);
  return text;
}

// ---------- OpenAI-compatible (OpenAI, Requesty) ----------

async function callOpenAI(model, { system, messages, json, maxOutputTokens }, cfg) {
  const toPart = (part) => part.type === 'image'
    ? { type: 'image_url', image_url: { url: `data:${part.mimeType};base64,${part.data}` } }
    : { type: 'text', text: part.text };
  const chatMessages = [];
  if (system) chatMessages.push({ role: 'system', content: system });
  for (const m of messages) {
    chatMessages.push(m.role === 'assistant'
      ? { role: 'assistant', content: m.parts.map(x => x.text || '').join('\n') }
      : { role: 'user', content: m.parts.map(toPart) });
  }
  const body = { model, messages: chatMessages, max_completion_tokens: maxOutputTokens };

  const { ok, status, data } = await postJson(`${cfg.base}${cfg.path}`, {
    authorization: `Bearer ${cfg.key}`,
  }, body);
  if (!ok) throw fail(status, data, `AI request failed (${status})`);
  const choice = data.choices?.[0];
  const text = String(choice?.message?.content || '').trim();
  if (!text) {
    // Free models sometimes return an empty reply. Treat it as temporary so the backup model is tried.
    const reason = choice?.finish_reason === 'length'
      ? 'the reply ran out of space before the answer was written'
      : (choice?.finish_reason || 'empty reply');
    const err = new HttpError(502, `AI returned no answer (${reason})`);
    err.busy = true;
    throw err;
  }
  return text;
}
