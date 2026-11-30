// Turns on phone and computer alerts for new problem reports.
export function alertsSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function keyToBytes(base64url) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const b64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

import { getCitizen, getCitizenToken } from '@/lib/citizenSession';

export async function enableAlerts() {
  if (!alertsSupported()) {
    throw new Error('This browser cannot show alerts. On iPhone, first add this site to the Home Screen (Share → Add to Home Screen), then open it from there.');
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Alerts were not allowed. You can allow them later in the browser settings for this site.');
  }
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { key } = await fetch('/api/push/key').then(r => r.json());
  if (!key) throw new Error('Alerts are not set up on the server yet.');
  const existing = await reg.pushManager.getSubscription();
  const sub = existing || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) });
  const token = getCitizenToken();
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!res.ok) throw new Error('Could not save the alert subscription. Try again.');
  localStorage.setItem('mv_alerts', 'on');
  // Remember which citizen this phone is linked to, so personal alerts reach the right person.
  const citizen = getCitizen();
  if (citizen) localStorage.setItem('mv_alerts_citizen', citizen.id);
  else localStorage.removeItem('mv_alerts_citizen');
  return true;
}
