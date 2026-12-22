// Used by both the Cloudflare Pages Function (production) and the Vite dev server.
export async function checkUrl(target, timeoutMs = 15000) {
  let url;
  try {
    url = new URL(target);
  } catch {
    return { ok: false, status: null, duration: 0, error: 'Invalid URL' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, status: null, duration: 0, error: 'Only http and https URLs are supported' };
  }

  const timeout = Math.min(Math.max(Number(timeoutMs) || 15000, 1000), 30000);
  const started = Date.now();
  try {
    const res = await fetchFollowingRedirects(url, AbortSignal.timeout(timeout));
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      duration: Date.now() - started,
    };
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      ok: false,
      status: null,
      duration: Date.now() - started,
      error: timedOut ? 'Request timed out' : describeError(err),
    };
  }
}

const MAX_REDIRECTS = 10;

// fetch's built-in redirect handling drops cookies between hops, which makes sites that
// set a session cookie and redirect back to themselves (e.g. Streamlit Cloud) loop forever.
async function fetchFollowingRedirects(startUrl, signal) {
  const cookies = new Map(); // hostname -> Map(name -> value)
  let current = new URL(startUrl);
  let res;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const jar = cookies.get(current.hostname);
    const headers = {
      'User-Agent': 'KeeppingUpdate/1.0 (+uptime ping)',
      'Cache-Control': 'no-cache',
    };
    if (jar?.size) {
      headers.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    }

    res = await fetch(current.toString(), { method: 'GET', redirect: 'manual', headers, signal });

    const setCookies = res.headers.getSetCookie?.() ?? [];
    if (setCookies.length) {
      const hostJar = jar ?? new Map();
      for (const line of setCookies) {
        const pair = line.split(';')[0];
        const eq = pair.indexOf('=');
        if (eq > 0) hostJar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
      }
      cookies.set(current.hostname, hostJar);
    }

    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) break;

    try {
      await res.body?.cancel();
    } catch {
      /* ignore */
    }
    current = new URL(location, current);
  }

  try {
    await res.body?.cancel();
  } catch {
    /* body already consumed or not cancelable */
  }
  return res;
}

function describeError(err) {
  const cause = err?.cause;
  const detail = cause?.code || cause?.message;
  if (err?.message === 'fetch failed' && detail) return `fetch failed (${detail})`;
  return err?.message || 'Network error';
}
