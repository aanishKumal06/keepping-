export const DEFAULT_SEQUENCE = [10, 6, 9, 7];
export const MINUTE = 60 * 1000;

export function wrapIndex(sequence, index) {
  const len = sequence?.length || 0;
  if (!len) return 0;
  const i = Number.isInteger(index) ? index : 0;
  return ((i % len) + len) % len;
}

/** Parses "10, 6, 9, 7" into [10, 6, 9, 7]. Returns null when invalid. */
export function parseSequence(text) {
  const parts = String(text)
    .split(/[\s,→>-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 1440)) return null;
  return nums;
}

export function sequenceToText(sequence) {
  return (sequence || DEFAULT_SEQUENCE).join(', ');
}

/** True when `order` is a permutation of 0..length-1. */
function isValidOrder(order, length) {
  if (!Array.isArray(order) || order.length !== length) return false;
  const seen = new Set(order);
  return seen.size === length && order.every((i) => Number.isInteger(i) && i >= 0 && i < length);
}

/**
 * A random order of the sequence's positions (Fisher–Yates).
 * When `avoidValue` is given, the first interval of the new round won't repeat it,
 * so the same wait never runs twice in a row across rounds (unless every value is equal).
 */
export function shuffledOrder(sequence, avoidValue = null, random = Math.random) {
  const order = sequence.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (avoidValue != null && order.length > 1 && sequence[order[0]] === avoidValue) {
    const swap = order.findIndex((i) => sequence[i] !== avoidValue);
    if (swap > 0) [order[0], order[swap]] = [order[swap], order[0]];
  }
  return order;
}

/**
 * Applied after every scheduled request.
 * Each round uses every interval of the sequence exactly once, in a random order
 * (e.g. 9 → 6 → 10 → 7). When a round ends, a new random order is picked automatically.
 *
 * `site.order` is the current round's order (indexes into `site.sequence`) and
 * `site.sequenceIndex` is the position within that round. Both are created/repaired
 * here, so missing or stale values (e.g. after the sequence was edited) are safe.
 */
export function advanceSchedule(site, at, random = Math.random) {
  const { sequence } = site;
  let order = site.order;
  let pos = Number.isInteger(site.sequenceIndex) ? site.sequenceIndex : 0;

  if (!isValidOrder(order, sequence.length)) {
    order = shuffledOrder(sequence, null, random);
    pos = 0;
  } else if (pos < 0 || pos >= sequence.length) {
    // Round finished: start a new one in a fresh random order.
    order = shuffledOrder(sequence, sequence[order[order.length - 1]], random);
    pos = 0;
  }

  const idx = order[pos];
  return {
    currentIntervalIndex: idx,
    nextRunAt: at + sequence[idx] * MINUTE,
    sequenceIndex: pos + 1, // reaching sequence.length triggers a new round next time
    order,
  };
}

export function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeUrl(input) {
  let value = String(input || '').trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * The part of a website that is saved in the website list.
 * Run state (last status, next run, sequence position) lives on the server, not in the file.
 * Returns null when the entry is unusable (bad URL).
 */
export function toSiteConfig(raw) {
  const url = normalizeUrl(raw?.url);
  if (!url) return null;
  const sequence =
    Array.isArray(raw?.sequence) && raw.sequence.length && raw.sequence.every((n) => Number.isInteger(n) && n >= 1 && n <= 1440)
      ? raw.sequence.slice(0, 50)
      : [...DEFAULT_SEQUENCE];
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id.slice(0, 64) : createId(),
    name: String(raw?.name || 'Untitled website').trim().slice(0, 100) || 'Untitled website',
    url,
    monitoring: Boolean(raw?.monitoring),
    sequence,
    createdAt: Number.isFinite(raw?.createdAt) ? raw.createdAt : Date.now(),
  };
}

/** Fills in missing fields so older/partial saved data always restores safely. */
export function normalizeWebsite(raw) {
  const sequence =
    Array.isArray(raw?.sequence) && raw.sequence.length && raw.sequence.every((n) => Number.isInteger(n) && n > 0)
      ? raw.sequence
      : [...DEFAULT_SEQUENCE];
  const monitoring = Boolean(raw?.monitoring);
  return {
    id: raw?.id || createId(),
    name: raw?.name || 'Untitled website',
    url: raw?.url || '',
    monitoring,
    sequence,
    sequenceIndex: wrapIndex(sequence, raw?.sequenceIndex ?? 0),
    currentIntervalIndex: Number.isInteger(raw?.currentIntervalIndex)
      ? wrapIndex(sequence, raw.currentIntervalIndex)
      : null,
    nextRunAt: monitoring ? raw?.nextRunAt ?? Date.now() : null,
    lastRequestAt: raw?.lastRequestAt ?? null,
    lastStatus: raw?.lastStatus ?? null,
    lastOk: raw?.lastOk ?? null,
    lastDuration: raw?.lastDuration ?? null,
    lastError: raw?.lastError ?? null,
    createdAt: raw?.createdAt ?? Date.now(),
    updatedAt: raw?.updatedAt ?? Date.now(),
  };
}
