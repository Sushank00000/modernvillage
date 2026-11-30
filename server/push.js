// Web push alerts. Each browser or phone that allows alerts gives a subscription, stored here.
// - New problem reports go to everyone with a subscription.
// - A panchayat message or strike notice goes only to the reporter it is about (their subscriptions
//   are linked to their citizen account when they turn alerts on while logged in).
// Keys come from VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server.
import { HttpError } from './errors.js';

const ENDPOINT_PATTERN = /^https:\/\//;

// Used by the tests to capture what would be sent, without a real push service.
let senderOverride = null;
export function _setSenderForTests(fn) { senderOverride = fn; }

export function publicKey() {
  return process.env.VAPID_PUBLIC_KEY || null;
}

export function validSubscription(sub) {
  return Boolean(sub && typeof sub.endpoint === 'string' && ENDPOINT_PATTERN.test(sub.endpoint)
    && sub.keys && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string');
}

// citizenId is set when the person turned alerts on while logged in; null for anonymous alerts.
export async function saveSubscription(store, sub, citizenId = null) {
  if (!validSubscription(sub)) throw new HttpError(400, 'Invalid alert subscription');
  for (const old of (await store.list('subscriptions', { limit: 1000 })).filter(s => s.endpoint === sub.endpoint)) {
    await store.remove('subscriptions', old.id);
  }
  const now = new Date().toISOString();
  await store.insert('subscriptions', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    citizen_id: citizenId || null,
  });
}

export async function removeSubscription(store, endpoint) {
  for (const s of (await store.list('subscriptions', { limit: 1000 })).filter(x => x.endpoint === endpoint)) {
    await store.remove('subscriptions', s.id);
  }
}

// Sends one payload to a list of subscriptions. Expired subscriptions are removed.
async function deliver(store, subs, payload) {
  let send = senderOverride;
  if (!send) {
    const pub = publicKey();
    const priv = process.env.VAPID_PRIVATE_KEY;
    if (!pub || !priv) return { sent: 0, reason: 'alerts not configured' };
    let webpush;
    try {
      ({ default: webpush } = await import('web-push'));
    } catch {
      return { sent: 0, reason: 'web-push package not installed' };
    }
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.org', pub, priv);
    send = (target, body) => webpush.sendNotification(target, body, { TTL: 3600 });
  }
  const body = JSON.stringify(payload);
  let sent = 0;
  for (const sub of subs) {
    try {
      await send({ endpoint: sub.endpoint, keys: sub.keys }, body);
      sent++;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await store.remove('subscriptions', sub.id);
    }
  }
  return { sent };
}

// A new problem report: everyone with alerts on is told.
export async function notifyNewReport(store, report) {
  const subs = await store.list('subscriptions', { limit: 1000 });
  return deliver(store, subs, {
    title: 'New problem reported',
    body: `${report.title} · ${report.panchayat_name || 'Gram Panchayat'}`,
    url: '/all-reports',
  });
}

// A message from the panchayat to one reporter: only that reporter's phones are told.
// The notification does not show the message text, so it stays private on a locked screen.
export async function notifyCitizen(store, citizenId, payload) {
  if (!citizenId) return { sent: 0 };
  const subs = (await store.list('subscriptions', { limit: 1000 })).filter(s => s.citizen_id === citizenId);
  return deliver(store, subs, payload);
}

export const PANCHAYAT_MESSAGE_ALERT = {
  title: 'Message from the panchayat',
  body: 'Open My Reports to read it and reply.',
  url: '/my-reports',
};
