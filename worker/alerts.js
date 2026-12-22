import { EmailMessage } from 'cloudflare:email';

// Emails go out through Cloudflare Email Routing (binding ALERT_EMAIL in wrangler.jsonc).
// ALERT_FROM is an address on a domain with Email Routing enabled;
// ALERT_TO is a verified destination address, stored as a secret.

function header(value) {
  // Keep header values on one line.
  return String(value).replace(/[\r\n]+/g, ' ');
}

export async function sendAlert(env, subject, text, { throwOnError = false } = {}) {
  if (!env.ALERT_EMAIL || !env.ALERT_FROM || !env.ALERT_TO) {
    if (throwOnError) throw new Error('Email alerts are not set up: ALERT_FROM or the ALERT_TO secret is missing.');
    console.warn('Email alert skipped: ALERT_EMAIL, ALERT_FROM or ALERT_TO is not set.');
    return;
  }
  const raw = [
    `From: KeepPing <${header(env.ALERT_FROM)}>`,
    `To: ${header(env.ALERT_TO)}`,
    `Subject: ${header(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${header(env.ALERT_FROM).split('@')[1] || 'keepping'}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    text,
  ].join('\r\n');
  try {
    await env.ALERT_EMAIL.send(new EmailMessage(env.ALERT_FROM, env.ALERT_TO, raw));
  } catch (err) {
    if (throwOnError) throw err;
    // A failed email must never stop the pings.
    console.error('Could not send alert email:', err?.message || err);
  }
}

function describe(entry) {
  return entry.error || (entry.status != null ? `HTTP ${entry.status}` : 'No response');
}

/** Failed requests in a row before a site's monitoring is paused. */
export const MAX_FAILURES = 5;

/**
 * An email for every failed request (the 5th in a row also says monitoring was paused),
 * and one when the site responds again. `run.failCount` is already updated.
 */
export async function alertOnChange(env, site, run, entry) {
  const time = new Date(entry.at).toUTCString();
  if (!entry.ok) {
    run.alerted = true;
    const paused = run.failCount >= MAX_FAILURES;
    await sendAlert(
      env,
      paused ? `PAUSED: ${site.name} failed ${MAX_FAILURES} times` : `FAILED (${run.failCount}/${MAX_FAILURES}): ${site.name}`,
      `A request to ${site.name} failed (${run.failCount} of ${MAX_FAILURES} in a row).

URL: ${site.url}
Error: ${describe(entry)}
Time: ${time}

` +
        (paused
          ? `Monitoring for this website has been paused. Turn it back on from My Websites in KeepPing.`
          : `After ${MAX_FAILURES} failed requests in a row, monitoring for this website is paused.`)
    );
  } else if (run.alerted) {
    run.alerted = false;
    await sendAlert(
      env,
      `UP: ${site.name}`,
      `${site.name} is responding again.

URL: ${site.url}
Status: ${entry.status ?? 'OK'} in ${entry.duration} ms
Time: ${time}`
    );
  }
}
