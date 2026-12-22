import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import { useApp } from '../context/AppContext.jsx';

export default function Layout() {
  const { loading, loaded, saving, syncError, sync } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className={`shell ${menuOpen ? 'menu-open' : ''}`}>
      <header className="topbar">
        <span className="brand">
          Keepping<span>Update</span>
        </span>
        <button className="menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Toggle navigation">
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </header>
      <Sidebar />
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
      <main className="main">
        {syncError ? (
          <div className="sync-banner is-error" role="alert">
            <span>{syncError}</span>
            <button className="link-btn" onClick={sync} disabled={loading}>
              {loading ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        ) : !loaded ? (
          <div className="sync-banner">Loading websites…</div>
        ) : saving ? (
          <div className="sync-banner">Saving…</div>
        ) : null}
        <Outlet />
      </main>
    </div>
  );
}
