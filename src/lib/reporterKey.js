// A random id kept in this browser. It marks the reports this browser submitted,
// so the reporter (and only the reporter) can see "Work done" for them.
const KEY = 'modernvillage_reporter';

export function getReporterKey() {
  try {
    let key = localStorage.getItem(KEY);
    if (!key) {
      key = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      localStorage.setItem(KEY, key);
    }
    return key;
  } catch {
    return 'unavailable';
  }
}
