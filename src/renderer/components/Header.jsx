import { useEffect, useRef, useState } from 'react';
import { getNavigationItem } from '../navigation';
import AppIcon from './AppIcon';

function getInitials(user) {
  const source = String(user?.displayName || user?.username || 'A').trim();
  return source.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
}

function Header({ activePage, user, onNavigate, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const userAreaRef = useRef(null);
  const currentPage = getNavigationItem(activePage);
  const displayName = user.displayName || user.username || 'Administrateur';

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!userAreaRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
      setMenuOpen(false);
    }
  }

  return (
    <header className="react-topbar">
      <div className="react-page-heading">
        <span>Espace de pilotage</span>
        <h1>{currentPage.label}</h1>
        <p>{currentPage.description}</p>
      </div>
      <div className="react-user-area" ref={userAreaRef}>
        <button className="react-user-toggle" type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <span className="react-avatar" aria-hidden="true">{getInitials(user)}</span>
          <span className="react-user-copy"><strong>{displayName}</strong><small>Administrateur</small></span>
          <AppIcon name="chevronDown" size={17} />
        </button>
        {menuOpen && (
          <section className="react-user-menu" role="menu" aria-label="Compte administrateur">
            <div className="react-user-profile">
              <span className="react-avatar" aria-hidden="true">{getInitials(user)}</span>
              <div><strong>{displayName}</strong><span>Administrateur</span></div>
            </div>
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate('settings'); }}>
              <AppIcon name="settings" size={18} /><span>Paramètres</span>
            </button>
            <div className="react-user-divider" />
            <button className="react-logout" type="button" role="menuitem" disabled={loggingOut} onClick={handleLogout}>
              <AppIcon name="logout" size={18} /><span>{loggingOut ? 'Déconnexion…' : 'Déconnexion'}</span>
            </button>
          </section>
        )}
      </div>
    </header>
  );
}

export default Header;
