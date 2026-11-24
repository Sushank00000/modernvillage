// Web search through Tavily (free tier, https://tavily.com). Key: TAVILY_API_KEY (server only).
import { HttpError } from './errors.js';

export function webSearchConfigured() {
  return Boolean(process.env.TAVILY_API_KEY);
}

// Runs each query and returns unique results: [{ title, url, content }]
export async function webSearch(queries, maxPerQuery = 5) {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new HttpError(400, 'TAVILY_API_KEY is not set.');
  const base = (process.env.TAVILY_BASE_URL || 'https://api.tavily.com').replace(/\/$/, '');
  const seen = new Map();
  for (const query of queries) {
    const r = await fetch(`${base}/search`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ query, max_results: maxPerQuery, search_depth: 'basic' }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const message = data?.detail?.error || data?.error || data?.message || `Search failed (${r.status})`;
      throw new HttpError(502, `Web search: ${message}`);
    }
    for (const item of data.results || []) {
      if (item.url && !seen.has(item.url)) {
        seen.set(item.url, { title: String(item.title || ''), url: String(item.url), content: String(item.content || '').slice(0, 600) });
      }
    }
  }
  return [...seen.values()].slice(0, 20);
}

// Picks the search result that best matches a scheme name (used when the model gives no link).
// Returns the URL, or '' when nothing matches well enough.
export function bestMatchUrl(name, results) {
  const words = String(name || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3);
  if (words.length === 0) return '';
  let best = { url: '', score: 0 };
  for (const r of results) {
    const text = `${r.title} ${r.content} ${r.url}`.toLowerCase();
    const score = words.filter(w => text.includes(w)).length;
    if (score > best.score) best = { url: r.url, score };
  }
  return best.score >= Math.min(2, words.length) ? best.url : '';
}
