import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import WebsiteCard from '../components/WebsiteCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'monitoring', label: 'Monitoring' },
  { id: 'stopped', label: 'Stopped' },
  { id: 'failing', label: 'Failing' },
  { id: 'healthy', label: 'Healthy' },
];

const SORTS = {
  added: (a, b) => a.createdAt - b.createdAt,
  name: (a, b) => a.name.localeCompare(b.name),
  next: (a, b) => (a.nextRunAt ?? Infinity) - (b.nextRunAt ?? Infinity),
  recent: (a, b) => (b.lastRequestAt ?? 0) - (a.lastRequestAt ?? 0),
};

export default function MyWebsites() {
  const { websites, deleteWebsite, startMonitoring, stopMonitoring, toast } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('added');
  const [toDelete, setToDelete] = useState(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return websites
      .filter((w) => !q || w.name.toLowerCase().includes(q) || w.url.toLowerCase().includes(q))
      .filter((w) => {
        if (filter === 'monitoring') return w.monitoring;
        if (filter === 'stopped') return !w.monitoring;
        if (filter === 'failing') return w.lastOk === false;
        if (filter === 'healthy') return w.lastOk === true;
        return true;
      })
      .sort(SORTS[sort]);
  }, [websites, query, filter, sort]);

  const counts = useMemo(
    () => ({
      all: websites.length,
      monitoring: websites.filter((w) => w.monitoring).length,
      stopped: websites.filter((w) => !w.monitoring).length,
      failing: websites.filter((w) => w.lastOk === false).length,
      healthy: websites.filter((w) => w.lastOk === true).length,
    }),
    [websites]
  );

  const confirmDelete = () => {
    deleteWebsite(toDelete.id);
    toast(`${toDelete.name} deleted.`, 'info');
    setToDelete(null);
  };

  const setAll = (on) => {
    websites.forEach((w) => (on ? !w.monitoring && startMonitoring(w.id) : w.monitoring && stopMonitoring(w.id)));
    toast(on ? 'Monitoring started for all websites.' : 'Monitoring stopped for all websites.', 'info');
  };

  if (websites.length === 0) {
    return (
      <div className="page">
        <PageHeader label="My websites" lines={['Nothing here', 'yet.']} />
        <section className="empty">
          <span className="empty-plus">+</span>
          <h3>No websites added</h3>
          <p className="muted">Add your first website to start the 10 → 6 → 9 → 7 minute request rhythm.</p>
          <Link to="/add" className="btn btn-primary">
            Add Website
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader label="My websites" lines={['Every address,', 'in one place.']}>
        <div className="header-actions">
          <Link to="/add" className="btn btn-primary">
            + Add Website
          </Link>
          {counts.stopped > 0 && (
            <button className="btn btn-ghost" onClick={() => setAll(true)}>
              Start all
            </button>
          )}
          {counts.monitoring > 0 && (
            <button className="btn btn-ghost" onClick={() => setAll(false)}>
              Stop all
            </button>
          )}
        </div>
      </PageHeader>

      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search by name or URL…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search websites"
        />
        <div className="filters" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.id} className={`filter ${filter === f.id ? 'active' : ''}`} onClick={() => setFilter(f.id)}>
              {f.label} <span className="filter-count">{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort websites">
          <option value="added">Sort: Date added</option>
          <option value="name">Sort: Name</option>
          <option value="next">Sort: Next request</option>
          <option value="recent">Sort: Last request</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <section className="empty">
          <h3>No matches</h3>
          <p className="muted">No websites match your search or filter.</p>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            Clear filters
          </button>
        </section>
      ) : (
        <div className="cards">
          {visible.map((site, i) => (
            <WebsiteCard key={site.id} site={site} index={i} onDelete={setToDelete} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete website?"
        message={toDelete ? `"${toDelete.name}" will be removed and its monitoring stopped. Request history is kept.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
