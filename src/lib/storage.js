export const STORAGE_KEYS = {
  websites: 'keepping.websites',
  history: 'keepping.history',
  historyClearedAt: 'keepping.historyClearedAt',
  settings: 'keepping.settings',
};

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable (private mode) */
  }
}
