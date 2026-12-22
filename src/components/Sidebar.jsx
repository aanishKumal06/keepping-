import { NavLink } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';

const LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/add', label: 'Add Website' },
  { to: '/websites', label: 'My Websites' },
  { to: '/settings', label: 'Settings' },
  { to: '/setup', label: 'Setup Guide' },
];

export default function Sidebar() {
  const { websites } = useApp();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand">
          Keepping<span>Update</span>
        </span>
        <p className="brand-tag">Monitor. Request. Repeat.</p>
      </div>

      <nav className="nav">
        {LINKS.map((link, i) => (
          <NavLink key={link.to} to={link.to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <span className="nav-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="nav-label">{link.label}</span>
            {link.to === '/websites' && websites.length > 0 && <span className="nav-count">{websites.length}</span>}
            <span className="nav-plus">+</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
