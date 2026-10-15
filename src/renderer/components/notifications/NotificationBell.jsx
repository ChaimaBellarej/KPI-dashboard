import AppIcon from '../AppIcon';
import NotificationPanel from './NotificationPanel';

function NotificationBell({ open, alerts, context, loading, error, onToggle, onSelect, onNavigate }) {
  const count = alerts.length;
  const bellClass = `tw-button react-notification-bell relative size-[42px] grid place-items-center p-0 border rounded-[13px] font-sans cursor-pointer shadow-[0_5px_18px_rgba(17,17,17,0.035)] transition-[color,background-color,border-color,transform] duration-[180ms] ease focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2 ${open ? 'active -translate-y-px border-[#b9da9f] bg-brand-soft text-[#397708]' : 'border-border bg-surface text-muted hover:-translate-y-px hover:border-[#b9da9f] hover:bg-brand-soft hover:text-[#397708]'}`;
  return (
    <>
      <button
        className={bellClass}
        type="button"
        aria-label={count ? `Ouvrir le centre d’alertes, ${count} alerte${count > 1 ? 's' : ''} active${count > 1 ? 's' : ''}` : 'Ouvrir le centre d’alertes'}
        aria-expanded={open}
        aria-controls="active-alerts-panel"
        onClick={onToggle}
      >
        <AppIcon name="bell" size={19} />
        {!loading && !error && count > 0 && <span className="react-notification-badge absolute -top-[5px] -right-[5px] min-w-[19px] h-[19px] grid place-items-center py-0 px-[5px] border-2 border-background rounded-pill bg-[#d94f4f] text-white text-[8px] font-extrabold leading-none">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && <NotificationPanel alerts={alerts} context={context} loading={loading} error={error} onSelect={onSelect} onNavigate={onNavigate} />}
    </>
  );
}

export default NotificationBell;
