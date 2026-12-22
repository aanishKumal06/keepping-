import { dbGet, dbSet } from './db.js';
import { HttpError } from './http.js';
import { toSiteConfig } from '../src/lib/schedule.js';

// The website list. Without a GITHUB_TOKEN it is kept in D1, so the app runs with no setup.
// With one, it is data/sites.json, read and written through the GitHub Contents API.
// The API (unlike raw.githubusercontent.com) is not CDN-cached, so edits show up right away.

const SITES_KEY = 'sites';

function settings(env) {
  if (!env.GITHUB_REPO) throw new HttpError(500, 'The GITHUB_REPO variable is not set in wrangler.jsonc.');
  return {
    url: `https://api.github.com/repos/${env.GITHUB_REPO}/contents/${env.SITES_PATH || 'data/sites.json'}`,
    branch: env.GITHUB_BRANCH || 'main',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'KeepPing-Worker',
    },
  };
}

function encodeBase64(text) {
  let bin = '';
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte);
  return btoa(bin);
}

function decodeBase64(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function cleanSites(list) {
  return (Array.isArray(list) ? list : []).map(toSiteConfig).filter(Boolean);
}

/** Returns { sites, sha }. A missing file is treated as an empty list (sha: null). */
export async function readSites(env) {
  if (!env.GITHUB_TOKEN) return { sites: cleanSites(await dbGet(env, SITES_KEY)), sha: null };
  const gh = settings(env);
  const res = await fetch(`${gh.url}?ref=${encodeURIComponent(gh.branch)}`, { headers: gh.headers });
  if (res.status === 404) return { sites: [], sha: null };
  if (!res.ok) throw new HttpError(502, `GitHub read failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  let parsed;
  try {
    parsed = JSON.parse(decodeBase64(data.content));
  } catch {
    throw new HttpError(502, `${env.SITES_PATH} on GitHub is not valid JSON.`);
  }
  return { sites: cleanSites(parsed?.sites), sha: data.sha };
}

/** Saves the list. On GitHub, `sha` must be the version the client last saw; a mismatch throws 409. */
export async function writeSites(env, sites, sha) {
  const clean = cleanSites(sites);
  if (clean.length > 50) throw new HttpError(400, 'At most 50 websites are supported.');
  const ids = new Set();
  for (const s of clean) {
    if (ids.has(s.id)) throw new HttpError(400, `Duplicate website id ${s.id}`);
    ids.add(s.id);
  }

  if (!env.GITHUB_TOKEN) {
    await dbSet(env, SITES_KEY, clean);
    return { sites: clean, sha: null };
  }

  const gh = settings(env);
  const body = {
    // [skip ci] stops a Git-connected Cloudflare build from redeploying on every edit.
    message: 'Update sites via KeepPing [skip ci]',
    content: encodeBase64(`${JSON.stringify({ sites: clean }, null, 2)}\n`),
    branch: gh.branch,
  };
  if (sha) body.sha = sha;

  const res = await fetch(gh.url, {
    method: 'PUT',
    headers: { ...gh.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 409 || res.status === 422) {
    throw new HttpError(409, 'The website list changed on GitHub since it was loaded. Reloading it.');
  }
  if (!res.ok) throw new HttpError(502, `GitHub write failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return { sites: clean, sha: data.content?.sha ?? null };
}
