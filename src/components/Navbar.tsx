import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/AppContext';
import { dashboardPath } from '../types';
import NotificationBell from './NotificationBell';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/browse', label: 'Browse' },
  { to: '/exchange', label: 'Exchange' },
  { to: '/library', label: 'Library' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        <Link to="/" className="logo" aria-label="SmartBook home">
          <span className="logo-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" stroke="#fff" strokeWidth="2" strokeLinecap="round"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" stroke="#fff" strokeWidth="2" strokeLinejoin="round"/><path d="M9 7h7M9 11h5" stroke="#ffd166" strokeWidth="2" strokeLinecap="round"/></svg>
          </span>
          <span className="logo-text">Smart<span>Book</span></span>
        </Link>

        <nav className="nav-center" aria-label="Primary">
          {NAV_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          <Link to="/cart" className="cart-btn" aria-label={`Cart, ${count} item(s)`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            {count > 0 && <span className="cart-badge">{count}</span>}
          </Link>

          {user ? (
            <>
              <NotificationBell />
              <span className="nav-user-chip" title={`${user.name} — ${user.email}`}>
                <span className="nav-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
                <span className="nav-user-name">{user.name.split(' ')[0]}</span>
                <span className="role-pill">{user.role}</span>
              </span>
              <Link to={dashboardPath(user.role)} className="btn btn-dark btn-sm nav-btn">Dashboard</Link>
              <button type="button" className="btn btn-outline btn-sm nav-btn" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm nav-btn">Login</Link>
              <Link to="/signup" className="btn btn-primary btn-sm nav-btn">Sign Up</Link>
            </>
          )}

          <button
            type="button"
            className="hamburger"
            aria-label="Toggle menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span /><span /><span />
          </button>
        </div>
      </div>

      {open && (
        <div className="mobile-menu">
          <div className="max-w-7xl mx-auto px-4">
            {NAV_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) => `mobile-link${isActive ? ' active' : ''}`}
              >
                {l.label}
              </NavLink>
            ))}
            {!user && (
              <div className="mobile-auth">
                <Link to="/login" className="btn btn-outline" onClick={() => setOpen(false)}>Login</Link>
                <Link to="/signup" className="btn btn-primary" onClick={() => setOpen(false)}>Sign Up</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
