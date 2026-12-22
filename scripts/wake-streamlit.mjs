// Keeps Streamlit Community Cloud apps awake (.github/workflows/streamlit-wake.yml).
//
// A plain HTTP ping (what the Worker and ping-all.mjs send) does not count as a visit
// on Streamlit Cloud: the URL returns 200 from Streamlit's own front-end shell whether the
// app is awake or asleep. Only a real browser session (JavaScript + WebSocket) counts,
// so this opens each *.streamlit.app site from data/sites.json in headless Chromium and
// clicks the "get this app back up" button if the app is sleeping.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const file = new URL('../data/sites.json', import.meta.url);
const { sites = [] } = JSON.parse(await readFile(file, 'utf8'));
const targets = sites.filter((s) => {
  if (!s.monitoring || !s.url) return false;
  try {
    return new URL(s.url).hostname.endsWith('.streamlit.app');
  } catch {
    return false;
  }
});

if (!targets.length) {
  console.log('No monitoring *.streamlit.app websites in data/sites.json.');
  process.exit(0);
}

// How long to keep the session open so Streamlit registers the visit.
const STAY_MS = 20000;
// After clicking the wake button the app has to boot, which can take a minute or two.
const WAKE_WAIT_MS = 120000;

const browser = await chromium.launch();
let failed = 0;

for (const site of targets) {
  const page = await browser.newPage();
  try {
    await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    // Give the shell time to decide whether to show the app or the sleep screen.
    await page.waitForTimeout(10000);

    const wakeButton = page.getByRole('button', { name: /get this app back up/i });
    if (await wakeButton.count()) {
      console.log(`ZZZ ${site.name}: asleep, waking  ${site.url}`);
      await wakeButton.first().click();
      // Wait until the sleep screen goes away (the app iframe takes over).
      await wakeButton.first().waitFor({ state: 'detached', timeout: WAKE_WAIT_MS }).catch(() => {});
      await page.waitForTimeout(STAY_MS);
      const stillAsleep = await wakeButton.count();
      console.log(`${stillAsleep ? 'ERR' : 'OK '} ${site.name}: ${stillAsleep ? 'still asleep' : 'woken up'}`);
      if (stillAsleep) failed++;
    } else {
      await page.waitForTimeout(STAY_MS);
      console.log(`OK  ${site.name}: awake  ${site.url}`);
    }
  } catch (err) {
    failed++;
    console.log(`ERR ${site.name}: ${err?.message || err}  ${site.url}`);
  } finally {
    await page.close();
  }
}

await browser.close();
console.log(`\n${targets.length - failed}/${targets.length} awake.`);
// Always exit 0, like ping-all.mjs: one sleepy site should not send a failure email every run.
