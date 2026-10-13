import { useEffect, useRef, useState } from 'react';
import { getNavigationItem } from '../navigation';
import useActiveAlerts from '../hooks/useActiveAlerts';
import AppIcon from './AppIcon';
import NotificationBell from './notifications/NotificationBell';

function getInitials(user) {
  const source = String(user?.displayName || user?.username || 'A').trim();
  return source.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
}

function Header({ activePage, user, onNavigate, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const userAreaRef = useRef(null);
  const notificationAreaRef = useRef(null);
  const alertState = useActiveAlerts();
  const currentPage = getNavigationItem(activePage);
  const displayName = user.displayName || user.username || 'Administrateur';

  useEffect(() => {
    if (!menuOpen && !notificationsOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!userAreaRef.current?.contains(event.target)) setMenuOpen(false);
      if (!notificationAreaRef.current?.contains(event.target)) setNotificationsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen, notificationsOpen]);

  useEffect(() => {
    setMenuOpen(false);
    setNotificationsOpen(false);
  }, [activePage]);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await onLogout();
      setMenuOpen(false);
    } catch {
      setLogoutError('Déconnexion impossible. Réessayez.');
    } finally {
      setLoggingOut(false);
    }
  }

  function navigateFromNotification(page) {
    setNotificationsOpen(false);
    onNavigate(page);
  }

  return (
    <header className="react-topbar">
      <div className="react-page-heading">
        <span>Espace de pilotage</span>
        <h1>{currentPage.label}</h1>
        <p>{currentPage.description}</p>
      </div>
      <div className="react-topbar-actions">
        <div className="react-notification-area" ref={notificationAreaRef}>
          <NotificationBell
            open={notificationsOpen}
            alerts={alertState.alerts}
            context={alertState.context}
            loading={alertState.loading}
            error={alertState.error}
            onToggle={() => { setMenuOpen(false); setNotificationsOpen((open) => !open); }}
            onSelect={(notification) => navigateFromNotification(notification.page)}
            onNavigate={navigateFromNotification}
          />
        </div>
        <div className="react-user-area" ref={userAreaRef}>
        <button className="react-user-toggle" type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => { setNotificationsOpen(false); setMenuOpen((open) => !open); }}>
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
            {logoutError && <p className="react-user-menu-error" role="alert">{logoutError}</p>}
          </section>
        )}
        </div>
      </div>
    </header>
  );
}

export default Header;
