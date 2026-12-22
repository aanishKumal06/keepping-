import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import SequenceChips from '../components/SequenceChips.jsx';
import { formatCountdown, hostOf } from '../lib/format.js';

export default function Dashboard() {
  const { websites, now, pending } = useApp();

  const active = websites.filter((w) => w.monitoring);
  const upcoming = active.filter((w) => w.nextRunAt != null).sort((a, b) => a.nextRunAt - b.nextRunAt);

  const stats = [
    { label: 'Websites', value: websites.length, note: 'saved configurations' },
    { label: 'Active monitoring', value: active.length, note: `${websites.length - active.length} stopped` },
    { label: 'Failing now', value: active.filter((w) => w.lastOk === false).length, note: 'failures are emailed to you' },
    { label: 'Upcoming requests', value: upcoming.length, note: upcoming[0] ? `next in ${formatCountdown(upcoming[0].nextRunAt - now)}` : 'nothing scheduled' },
  ];

  return (
    <div className="page">
      <PageHeader label="Dashboard" lines={['Monitor.', 'Request.', 'Repeat.']}>
        <p className="lead">Your websites, kept awake on a rhythm that doesn&apos;t look like a robot.</p>
      </PageHeader>

      <section className="stats">
        {stats.map((s, i) => (
          <div key={s.label} className="stat">
            <span className="stat-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
            <span className="muted small">{s.note}</span>
          </div>
        ))}
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="eyebrow">
            <span>Upcoming requests</span>
            <hr />
          </div>
          {upcoming.length === 0 ? (
            <div className="empty-inline">
              <p className="muted">No websites are being monitored right now.</p>
              <Link to={websites.length ? '/websites' : '/add'} className="link-btn">
                {websites.length ? 'Start monitoring a website →' : 'Add your first website →'}
              </Link>
            </div>
          ) : (
            <ol className="list">
              {upcoming.map((w, i) => (
                <li key={w.id} className="list-row">
                  <span className="list-num">{i + 1}</span>
                  <span className="list-main">
                    <strong>{w.name}</strong>
                    <span className="muted small">{hostOf(w.url)}</span>
                  </span>
                  <span className="mono">{pending.has(w.id) ? 'Sending…' : formatCountdown(w.nextRunAt - now)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel">
          <div className="eyebrow">
            <span>Active monitoring</span>
            <hr />
          </div>
          {active.length === 0 ? (
            <p className="muted">Monitoring is idle.</p>
          ) : (
            <ol className="list">
              {active.map((w, i) => (
                <li key={w.id} className="list-row list-row-stack">
                  <span className="list-num">{i + 1}</span>
                  <span className="list-main">
                    <strong>{w.name}</strong>
                    <SequenceChips sequence={w.sequence} activeIndex={w.currentIntervalIndex} />
                  </span>
                  <span className={`status status-${w.lastRequestAt == null ? 'neutral' : w.lastOk ? 'good' : 'bad'}`}>
                    {w.lastRequestAt == null ? 'Pending' : w.lastStatus ?? (w.lastOk ? 'OK' : 'ERR')}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="statement">
        <h2 className="display display-md">
          <span>We think of uptime as a rhythm —</span>
          <span className="display-last">10, 6, 9, 7, repeat.</span>
        </h2>
        <p className="muted">
          Alternating intervals keep free-tier hosts from sleeping without hammering them on a fixed beat. A Cloudflare
          cron sends the requests every minute it&apos;s due, so they keep running after you close this tab.
        </p>
      </section>
    </div>
  );
}
