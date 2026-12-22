import { checkUrl } from '../shared/ping-core.js';
import { toSiteConfig } from '../src/lib/schedule.js';
import { HttpError, json, readBody } from './http.js';
import { readSites, writeSites } from './sites.js';
import { sendAlert } from './alerts.js';
import { loadState, pingAndRecord, runScheduled, saveState } from './scheduler.js';

// Entry point when deployed as a Cloudflare Worker with static assets.
// The cron trigger in wrangler.jsonc calls `scheduled` every minute, so websites are
// pinged even when nobody has the app open.
// There is no login here: protect a deployed copy with Cloudflare Access (see README.md).
// (Cloudflare Pages uses functions/api/ping.js instead and has no cron.)

async function handleApi(request, env) {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;

  switch (route) {
    case 'GET /api/ping':
      return json(await checkUrl(url.searchParams.get('url') || '', url.searchParams.get('timeout')));

    case 'GET /api/sites':
      return json(await readSites(env));

    case 'PUT /api/sites': {
      const { sites, sha } = await readBody(request);
      if (!Array.isArray(sites)) throw new HttpError(400, '`sites` must be an array');
      return json(await writeSites(env, sites, sha));
    }

    case 'GET /api/status':
      return json(await loadState(env));

    case 'POST /api/test': {
      const site = toSiteConfig(await readBody(request));
      if (!site) throw new HttpError(400, 'Invalid website URL');
      const state = await loadState(env);
      const entry = await pingAndRecord(state, site, 'test');
      await saveState(env, state);
      return json({ entry, run: state.sites[site.id] });
    }

    case 'POST /api/test-email': {
      try {
        await sendAlert(env, 'KeepPing test email', 'This is a test. Failed-request alerts from KeepPing will arrive at this address.', {
          throwOnError: true,
        });
      } catch (err) {
        throw new HttpError(502, `Test email not sent: ${err?.message || err}`);
      }
      return json({ sent: true });
    }

    case 'DELETE /api/history': {
      // History is no longer stored, so there is nothing to clear.
      return json({ historyClearedAt: Date.now() });
    }

    default:
      throw new HttpError(404, 'Not found');
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await handleApi(request, env);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      return json({ error: err?.message || 'Server error' }, status);
    }
  },

  async scheduled(controller, env, ctx) {
    await runScheduled(env);
  },
};
