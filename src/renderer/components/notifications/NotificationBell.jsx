import AppIcon from '../AppIcon';
import useReadNotifications from '../../hooks/useReadNotifications';
import NotificationPanel from './NotificationPanel';

function NotificationBell({ open, alerts, context, loading, error, onToggle, onSelect, onNavigate }) {
  const { readIds, markAllRead } = useReadNotifications();
  const count = alerts.filter((alert) => !readIds.has(alert.id)).length;
  function selectNotification(notification) {
    markAllRead([notification.id]);
    onSelect(notification);
  }
  const bellClass = `tw-button react-notification-bell relative size-[40px] grid place-items-center p-0 border-0 rounded-full font-sans cursor-pointer transition-[color,background-color] duration-[180ms] ease focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2 ${open ? 'active bg-brand-soft text-[#397708]' : 'bg-[#f3f5f1] text-muted hover:bg-brand-soft hover:text-[#397708]'}`;
  return (
    <>
      <button
        className={bellClass}
        type="button"
        aria-label={count ? `Ouvrir le centre d’alertes, ${count} notification${count > 1 ? 's' : ''} non lue${count > 1 ? 's' : ''}` : 'Ouvrir le centre d’alertes'}
        aria-expanded={open}
        aria-controls="active-alerts-panel"
        onClick={onToggle}
      >
        <AppIcon name="bell" size={19} />
        {!loading && !error && count > 0 && <span className="react-notification-badge absolute -top-[3px] -right-[3px] min-w-[19px] h-[19px] grid place-items-center py-0 px-[5px] border-2 border-surface rounded-pill bg-[#d94f4f] text-white text-[8px] font-extrabold leading-none">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && <NotificationPanel alerts={alerts} context={context} loading={loading} error={error} readIds={readIds} unreadCount={count} onMarkAllRead={markAllRead} onSelect={selectNotification} onNavigate={onNavigate} />}
    </>
  );
}

export default NotificationBell;
