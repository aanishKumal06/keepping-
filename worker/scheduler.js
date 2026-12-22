import { checkUrl } from '../shared/ping-core.js';
import { advanceSchedule, createId } from '../src/lib/schedule.js';
import { dbGet, dbSet } from './db.js';
import { readSites, writeSites } from './sites.js';
import { alertOnChange, MAX_FAILURES } from './alerts.js';

// Run state (each site's last result, next run time, failure count) lives in one
// D1 row (binding DB), so each cron run costs at most one write. D1's free plan
// allows 100,000 row writes a day; KV's 1,000 is too few for a cron every minute.
const STATE_KEY = 'state';

// Render cold starts can take 30–60 s; give them the longest timeout checkUrl allows.
const PING_TIMEOUT_MS = 30000;
// Cron fires on minute boundaries; treat anything due within this window as due now.
const DUE_SLACK_MS = 30000;

export async function loadState(env) {
  const saved = await dbGet(env, STATE_KEY);
  // Request history is not kept; failures are emailed instead (see alerts.js).
  // `history` stays as an empty list so the app's API shape doesn't change.
  return {
    sites: saved?.sites && typeof saved.sites === 'object' ? saved.sites : {},
    history: [],
  };
}

export async function saveState(env, state) {
  // Only per-site run state is stored; history is never saved.
  try {
    await dbSet(env, STATE_KEY, { sites: state.sites });
  } catch (err) {
    // Pinging matters more than bookkeeping: if storage is over its daily limit, keep going.
    console.error('Could not save state:', err?.message || err);
  }
}

/** Pings one site and records the result in `state`. Returns the result entry. */
export async function pingAndRecord(state, site, kind) {
  const result = await checkUrl(site.url, PING_TIMEOUT_MS);
  const at = Date.now();
  const prev = state.sites[site.id] || {};
  const run = {
    ...prev,
    lastRequestAt: at,
    lastStatus: result.status,
    lastOk: result.ok,
    lastDuration: result.duration,
    lastError: result.error || null,
  };

  let intervalUsed = null;
  if (kind === 'scheduled') {
    const next = advanceSchedule({ sequence: site.sequence, sequenceIndex: prev.sequenceIndex, order: prev.order }, at);
    intervalUsed = site.sequence[next.currentIntervalIndex];
    Object.assign(run, next);
  }
  state.sites[site.id] = run;

  const entry = {
    id: createId(),
    websiteId: site.id,
    websiteName: site.name,
    url: site.url,
    at,
    kind,
    ok: result.ok,
    status: result.status,
    duration: result.duration,
    error: result.error || null,
    via: 'server',
    nextIntervalMinutes: intervalUsed,
  };
  return entry;
}

/** Cron entry point: pings every monitoring site whose next run is due. */
export async function runScheduled(env) {
  const now = Date.now();
  const [{ sites, sha }, state] = await Promise.all([readSites(env), loadState(env)]);

  let changed = false;

  // Forget run state for sites that were deleted from the list.
  const ids = new Set(sites.map((s) => s.id));
  for (const id of Object.keys(state.sites)) {
    if (!ids.has(id)) {
      delete state.sites[id];
      changed = true;
    }
  }

  // A stopped site starts its failure count from zero when monitoring is turned back on.
  for (const site of sites) {
    const run = state.sites[site.id];
    if (!site.monitoring && run?.failCount) {
      run.failCount = 0;
      changed = true;
    }
  }

  const failedOut = (s) => (state.sites[s.id]?.failCount ?? 0) >= MAX_FAILURES;
  const due = sites.filter((s) => s.monitoring && !failedOut(s) && (state.sites[s.id]?.nextRunAt ?? 0) <= now + DUE_SLACK_MS);
  // One request at a time, so sites are pinged in turn rather than all at once.
  const entries = [];
  for (const site of due) {
    const entry = await pingAndRecord(state, site, 'scheduled');
    const run = state.sites[site.id];
    run.failCount = entry.ok ? 0 : (run.failCount ?? 0) + 1;
    await alertOnChange(env, site, run, entry);
    entries.push(entry);
  }

  // After MAX_FAILURES failed requests in a row, stop monitoring the site,
  // so the app shows it as stopped. Retried on the next run if saving the list fails.
  const toPause = sites.filter((s) => s.monitoring && failedOut(s));
  if (toPause.length) {
    const pauseIds = new Set(toPause.map((s) => s.id));
    try {
      await writeSites(env, sites.map((s) => (pauseIds.has(s.id) ? { ...s, monitoring: false } : s)), sha);
      console.log(`Paused after ${MAX_FAILURES} failures: ${toPause.map((s) => s.name).join(', ')}`);
    } catch (err) {
      console.error('Could not pause failing sites:', err?.message || err);
    }
  }

  if (entries.length || changed) await saveState(env, state);
  for (const e of entries) {
    console.log(`${e.ok ? 'OK ' : 'ERR'} ${e.status ?? '-'} ${e.duration}ms ${e.url}${e.error ? ` (${e.error})` : ''}`);
  }
  return entries;
}
