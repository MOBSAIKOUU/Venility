import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { signOutUser } from '../auth/authService';
import { readableError } from '../shared/errors';
import Navigation from './Navigation';
import ErrorMessage from './ErrorMessage';

const roleNames = {
  student: 'Student workspace',
  officer: 'Organization workspace',
  admin: 'Administrator workspace',
};
export default function DashboardLayout({ sections, selected, onSelect, children }) {
  const { profile } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await signOutUser();
    } catch (reason) {
      setError(readableError(reason));
      setBusy(false);
    }
  }
  return (
    <div className="dashboard">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            v.
          </span>
          venility.
        </div>
        <p className="workspace-label">{roleNames[profile.role]}</p>
        <Navigation sections={sections} selected={selected} onSelect={onSelect} />
        <div className="sidebar-bottom">
          <p className="campus-note">
            A little more connected.
            <br />
            <span>A little more organized.</span>
          </p>
          <button className="secondary full-width" disabled={busy} onClick={logout}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>
      <div className="dashboard-body">
        <header className="topbar">
          <span>
            Campus management <span className="breadcrumb">/ {selected}</span>
          </span>
          <button className="user-menu" onClick={() => onSelect('My profile')}>
            <span className="avatar">{profile.fullName?.slice(0, 1).toUpperCase()}</span>
            <span>
              {profile.fullName}
              <small>{profile.role === 'officer' ? 'Organization officer' : profile.role}</small>
            </span>
          </button>
        </header>
        <main id="main-content" className="dashboard-content">
          <ErrorMessage>{error}</ErrorMessage>
          {children}
        </main>
        <footer className="dashboard-footer">Venility · A place for your campus community.</footer>
      </div>
    </div>
  );
}
