// Web push alerts. Each browser or phone that allows alerts gives a subscription, which is stored here.
// New problem reports are sent to every stored subscription. Keys come from the server settings
// VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (see the setup steps).
import { HttpError } from './errors.js';

const ENDPOINT_PATTERN = /^https:\/\//;

export function publicKey() {
  return process.env.VAPID_PUBLIC_KEY || null;
}

export function validSubscription(sub) {
  return Boolean(sub && typeof sub.endpoint === 'string' && ENDPOINT_PATTERN.test(sub.endpoint)
    && sub.keys && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string');
}

export async function saveSubscription(store, sub) {
  if (!validSubscription(sub)) throw new HttpError(400, 'Invalid alert subscription');
  for (const old of (await store.list('subscriptions', { limit: 1000 })).filter(s => s.endpoint === sub.endpoint)) {
    await store.remove('subscriptions', old.id);
  }
  const now = new Date().toISOString();
  await store.insert('subscriptions', {
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
  });
}

export async function removeSubscription(store, endpoint) {
  for (const s of (await store.list('subscriptions', { limit: 1000 })).filter(x => x.endpoint === endpoint)) {
    await store.remove('subscriptions', s.id);
  }
}

// Sends an alert to everyone who allowed alerts. Failed or expired subscriptions are removed.
export async function notifyNewReport(store, report) {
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
  const payload = JSON.stringify({
    title: 'New problem reported',
    body: `${report.title} · ${report.panchayat_name || 'Gram Panchayat'}`,
    url: '/all-reports',
  });
  let sent = 0;
  for (const sub of await store.list('subscriptions', { limit: 1000 })) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 3600 });
      sent++;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await store.remove('subscriptions', sub.id);
    }
  }
  return { sent };
}
