import AppIcon from '../AppIcon';
import NotificationItem from './NotificationItem';

const alertCountBadge = 'min-w-[27px] h-[27px] grid place-items-center px-[7px] rounded-pill bg-brand-soft text-[#397708] text-button';

function NotificationPanel({ alerts, context, loading, error, onSelect, onNavigate }) {
  return (
    <section className="react-notification-panel" id="active-alerts-panel" aria-label="Centre d’alertes">
      <header>
        <div><span>Situations actives</span><h2>Notifications</h2></div>
        {!loading && !error && <strong className={alertCountBadge}>{alerts.length}</strong>}
      </header>
      {context && <p className="react-notification-context">{[context.epic, context.sprint, context.scope].filter(Boolean).join(' · ')}</p>}
      <div className="react-notification-list">
        {loading && <div className="react-notification-state" role="status"><span className="react-spinner" /><p>Calcul des alertes actives…</p></div>}
        {!loading && error && <div className="react-notification-state react-notification-state--error" role="alert"><AppIcon name="alert" size={20} /><p>{error}</p></div>}
        {!loading && !error && !alerts.length && <div className="react-notification-state react-notification-state--empty"><AppIcon name="check" size={23} /><div><strong>Aucune alerte active</strong><p>Le sprint ne présente aucune situation nécessitant une attention particulière.</p></div></div>}
        {!loading && !error && alerts.map((notification) => (
          <NotificationItem notification={notification} onSelect={onSelect} key={notification.id} />
        ))}
      </div>
      <footer><button type="button" onClick={() => onNavigate('analysis')}>Voir l’analyse <AppIcon name="arrowRight" size={15} /></button></footer>
    </section>
  );
}

export default NotificationPanel;
