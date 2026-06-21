/**
 * Application shell: top navigation bar plus the routed page content.
 */

import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AccountSettings from './AccountSettings';

/**
 * Renders the navigation chrome around the current page.
 *
 * @returns {JSX.Element} Layout element.
 */
export default function Layout() {
  const { teacher, logout } = useAuth();
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);

  /** Logs out and returns to the login page. */
  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__brand">WorkTrack</div>
        <nav className="topbar__nav">
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/classes">Classes</NavLink>
          <NavLink to="/students">Students</NavLink>
          <NavLink to="/courses">Courses</NavLink>
        </nav>
        <div className="topbar__user">
          {teacher && (
            <button
              className="btn btn--ghost topbar__name-btn"
              onClick={() => setSettingsOpen(true)}
              title="Account settings"
            >
              {teacher.firstname} {teacher.lastname}
            </button>
          )}
          <button className="btn btn--ghost" onClick={handleLogout}>Sign out</button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <AccountSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
