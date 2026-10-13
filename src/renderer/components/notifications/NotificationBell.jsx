import AppIcon from '../AppIcon';
import NotificationPanel from './NotificationPanel';

function NotificationBell({ open, alerts, context, loading, error, onToggle, onSelect, onNavigate }) {
  const count = alerts.length;
  return (
    <>
      <button
        className={`react-notification-bell${open ? ' active' : ''}`}
        type="button"
        aria-label={count ? `Ouvrir le centre d’alertes, ${count} alerte${count > 1 ? 's' : ''} active${count > 1 ? 's' : ''}` : 'Ouvrir le centre d’alertes'}
        aria-expanded={open}
        aria-controls="active-alerts-panel"
        onClick={onToggle}
      >
        <AppIcon name="bell" size={19} />
        {!loading && !error && count > 0 && <span className="react-notification-badge">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && <NotificationPanel alerts={alerts} context={context} loading={loading} error={error} onSelect={onSelect} onNavigate={onNavigate} />}
    </>
  );
}

export default NotificationBell;
