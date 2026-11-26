// The citizen's verified session, kept in this browser after the phone number is confirmed.
const KEY = 'modernvillage_citizen';

export function getCitizen() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

export function getCitizenToken() {
  return getCitizen()?.token || undefined;
}

export function saveCitizen(token, citizen) {
  localStorage.setItem(KEY, JSON.stringify({ token, id: citizen.id, phone_masked: citizen.phone_masked }));
}

export function clearCitizen() {
  localStorage.removeItem(KEY);
}

// Shows only the last four digits of a number on public pages.
export function maskedTail(phone) {
  return phone ? `ending ${String(phone).slice(-4)}` : '';
}

