import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import SequenceChips from './SequenceChips.jsx';
import { formatCountdown, formatDateTime, formatRelative, hostOf } from '../lib/format.js';

function statusInfo(site) {
  if (site.lastRequestAt == null) return { label: 'No requests yet', tone: 'neutral' };
  if (!site.lastOk) return { label: site.lastStatus ? `HTTP ${site.lastStatus}` : site.lastError || 'Failed', tone: 'bad' };
  return { label: site.lastStatus ? `HTTP ${site.lastStatus}` : 'Reachable', tone: 'good' };
}

export default function WebsiteCard({ site, index, onDelete }) {
  const { now, pending, runRequest, startMonitoring, stopMonitoring, toast } = useApp();
  const navigate = useNavigate();
  const busy = pending.has(site.id);
  const status = statusInfo(site);
  const remaining = site.monitoring && site.nextRunAt != null ? site.nextRunAt - now : null;

  return (
    <article className={`card site-card ${site.monitoring ? 'is-live' : ''}`}>
      <div className="site-card-head">
        <span className="card-index">{String(index + 1).padStart(2, '0')}</span>
        <span className={`badge ${site.monitoring ? 'badge-live' : 'badge-off'}`}>
          <span className={`dot ${site.monitoring ? 'on' : ''}`} />
          {site.monitoring ? 'Monitoring' : 'Stopped'}
        </span>
      </div>

      <h3 className="site-name">{site.name}</h3>
      <a className="site-url" href={site.url} target="_blank" rel="noreferrer">
        {hostOf(site.url)} ↗
      </a>

      <dl className="site-meta">
        <div>
          <dt>Next request</dt>
          <dd className="mono big">{busy ? 'Sending…' : !site.monitoring ? '—' : remaining > 0 ? formatCountdown(remaining) : 'Due · ≤1 min'}</dd>
        </div>
        <div>
          <dt>Last HTTP status</dt>
          <dd>
            <span className={`status status-${status.tone}`}>{status.label}</span>
          </dd>
        </div>
        <div>
          <dt>Last request</dt>
          <dd title={formatDateTime(site.lastRequestAt)}>
            {formatRelative(site.lastRequestAt, now)}
            {site.lastDuration != null && <span className="muted"> · {site.lastDuration} ms</span>}
          </dd>
        </div>
        <div className="span-2">
          <dt>Interval sequence</dt>
          <dd>
            <SequenceChips sequence={site.sequence} activeIndex={site.monitoring ? site.currentIntervalIndex : null} />
          </dd>
        </div>
      </dl>

      <div className="site-actions">
        {site.monitoring ? (
          <button
            className="btn btn-ghost"
            onClick={() => {
              stopMonitoring(site.id);
              toast(`Stopped monitoring ${site.name}`, 'info');
            }}
          >
            Stop Monitoring
          </button>
        ) : (
          <button
            className="btn btn-primary"
            onClick={() => {
              startMonitoring(site.id);
              toast(`Started monitoring ${site.name}`, 'success');
            }}
          >
            Start Monitoring
          </button>
        )}
        <button className="btn btn-ghost" disabled={busy} onClick={() => runRequest(site.id)}>
          {busy ? 'Sending…' : 'Send Test Request'}
        </button>
        <button className="btn btn-ghost" onClick={() => navigate(`/websites/${site.id}/edit`)}>
          Edit
        </button>
        <button className="btn btn-ghost btn-danger-text" onClick={() => onDelete(site)}>
          Delete
        </button>
      </div>
    </article>
  );
}
