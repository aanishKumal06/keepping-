// Backup pinger for GitHub Actions (.github/workflows/keep-awake.yml).
// Pings every website in data/sites.json that has monitoring turned on.
// The Cloudflare cron is the main pinger; this only runs every 30 minutes.
import { readFile } from 'node:fs/promises';
import { checkUrl } from '../shared/ping-core.js';

const file = new URL('../data/sites.json', import.meta.url);
const { sites = [] } = JSON.parse(await readFile(file, 'utf8'));
const targets = sites.filter((s) => s.monitoring && s.url);

if (!targets.length) {
  console.log('No monitoring websites in data/sites.json.');
} else {
  // One request at a time.
  const results = [];
  for (const site of targets) results.push({ site, result: await checkUrl(site.url, 30000) });
  for (const { site, result } of results) {
    const mark = result.ok ? 'OK ' : 'ERR';
    console.log(`${mark} ${String(result.status ?? '-').padEnd(3)} ${String(result.duration).padStart(6)}ms  ${site.name}  ${site.url}${result.error ? `  (${result.error})` : ''}`);
  }
  const failed = results.filter((r) => !r.result.ok).length;
  console.log(`\n${results.length - failed}/${results.length} reachable.`);
}
// Always exit 0: one sleepy site should not send a failure email every run.
