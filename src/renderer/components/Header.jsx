import { useEffect, useRef, useState } from 'react';
import { getNavigationItem } from '../navigation';
import useActiveAlerts from '../hooks/useActiveAlerts';
import AppIcon from './AppIcon';
import NotificationBell from './notifications/NotificationBell';

const avatarClass = 'react-avatar size-9 inline-grid place-items-center shrink-0 rounded-[11px] bg-[#171a17] text-white text-[11px] font-sans font-extrabold';
const userMenuButton = 'tw-button w-full min-h-[39px] flex items-center gap-[10px] py-0 px-[10px] border-0 rounded-control bg-transparent text-muted text-[12px] font-sans font-[650] cursor-pointer hover:not-disabled:bg-background hover:not-disabled:text-foreground focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2 disabled:opacity-60 disabled:cursor-wait';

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
    <header className="relative z-[var(--z-header)] h-app-header min-h-app-header flex items-center justify-between gap-panel py-2 px-[30px] border-b border-[rgba(225,229,220,0.88)] bg-[rgba(247,249,245,0.88)] backdrop-blur-[16px] max-[700px]:px-[18px]">
      <div>
        <span className="text-[#4a8f0d] text-secondary font-[750] tracking-[0.08em] uppercase">Espace de pilotage</span>
        <h1 key={activePage} className="ui-enter mt-[3px] mb-0.5 text-page-title leading-[1.2] tracking-[-0.025em] max-[700px]:text-[19px]">{currentPage.label}</h1>
        <p className="m-0 text-muted text-page-subtitle leading-[1.55] max-[700px]:hidden">{currentPage.description}</p>
      </div>
      <div className="min-w-0 flex items-center gap-[10px] max-[700px]:gap-[7px]">
        <div className="react-notification-area relative z-[var(--z-user-dropdown)] shrink-0" ref={notificationAreaRef}>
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
        <div className="relative z-[var(--z-user-dropdown)] shrink-0" ref={userAreaRef}>
        <button className="tw-button min-h-12 flex items-center gap-[10px] py-[5px] pr-[9px] pl-1.5 border border-border rounded-[15px] bg-surface font-sans cursor-pointer shadow-[0_5px_18px_rgba(17,17,17,0.035)] transition-[border-color,box-shadow,transform] duration-[150ms] hover:border-[#d6ddcf] hover:shadow-[0_8px_22px_rgba(17,17,17,0.06)] focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2" type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => { setNotificationsOpen(false); setMenuOpen((open) => !open); }}>
          <span className={avatarClass} aria-hidden="true">{getInitials(user)}</span>
          <span className="min-w-[110px] grid gap-0.5 text-left max-[700px]:hidden"><strong className="text-[12px]">{displayName}</strong><small className="text-muted text-[10px]">Administrateur</small></span>
          <AppIcon name="chevronDown" size={17} />
        </button>
        {menuOpen && (
          <section className="ui-alert-enter absolute top-[calc(100%+9px)] right-0 z-[var(--z-user-dropdown)] w-[228px] p-2 border border-border rounded-[17px] bg-surface shadow-[0_20px_48px_rgba(17,17,17,0.13)]" role="menu" aria-label="Compte administrateur">
            <div className="flex items-center gap-[10px] p-2">
              <span className={avatarClass} aria-hidden="true">{getInitials(user)}</span>
              <div className="min-w-0 grid gap-0.5"><strong className="overflow-hidden text-[12px] text-ellipsis whitespace-nowrap">{displayName}</strong><span className="text-muted text-[10px]">Administrateur</span></div>
            </div>
            <button className={userMenuButton} type="button" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate('settings'); }}>
              <AppIcon name="settings" size={18} /><span>Paramètres</span>
            </button>
            <div className="h-px my-1.5 mx-[3px] bg-border" />
            <button className={`${userMenuButton} text-[#c73838]`} type="button" role="menuitem" disabled={loggingOut} onClick={handleLogout}>
              <AppIcon name="logout" size={18} /><span>{loggingOut ? 'Déconnexion…' : 'Déconnexion'}</span>
            </button>
            {logoutError && <p className="mt-1.5 mx-2 mb-[3px] ui-alert-enter ui-alert-enter text-[#b91c1c] text-[11px] leading-[1.4]" role="alert">{logoutError}</p>}
          </section>
        )}
        </div>
      </div>
    </header>
  );
}

export default Header;
