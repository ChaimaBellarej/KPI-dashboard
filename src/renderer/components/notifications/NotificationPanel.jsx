import { useMemo, useState } from 'react';
import useReadNotifications from '../../hooks/useReadNotifications';
import AppIcon from '../AppIcon';
import NotificationItem from './NotificationItem';

const alertCountBadge = 'min-w-[22px] h-[22px] grid place-items-center px-[6px] rounded-pill bg-brand-soft text-[#397708] text-[11px] font-bold leading-none';
const tabs = Object.freeze([
  Object.freeze({ id: 'all', label: 'Toutes', match: () => true }),
  Object.freeze({ id: 'critical', label: 'Critiques', match: (alert) => alert.tone === 'critical' }),
  Object.freeze({ id: 'watch', label: 'À surveiller', match: (alert) => alert.tone !== 'critical' && alert.kind !== 'deadline' }),
  Object.freeze({ id: 'deadline', label: 'Échéances', match: (alert) => alert.kind === 'deadline' }),
]);

function NotificationPanel({ alerts, context, loading, error, onSelect, onNavigate }) {
  const [activeTab, setActiveTab] = useState('all');
  const { readIds, markAllRead } = useReadNotifications();
  const currentTab = tabs.find((tab) => tab.id === activeTab) || tabs[0];
  const visibleAlerts = useMemo(() => alerts.filter(currentTab.match), [alerts, currentTab]);
  const hasUnread = alerts.some((alert) => !readIds.has(alert.id));
  const showList = !loading && !error;

  return (
    <section className="react-notification-panel" id="active-alerts-panel" aria-label="Centre d’alertes">
      <header>
        <div className="react-notification-panel__title"><h2>Notifications</h2>{showList && <strong className={alertCountBadge}>{alerts.length}</strong>}</div>
        {showList && alerts.length > 0 && <button type="button" disabled={!hasUnread} onClick={() => markAllRead(alerts.map((alert) => alert.id))}>Tout marquer lu</button>}
      </header>
      {context && <p className="react-notification-context">{[context.epic, context.sprint, context.scope].filter(Boolean).join(' · ')}</p>}
      {showList && alerts.length > 0 && (
        <div className="react-notification-tabs" role="tablist" aria-label="Filtrer les notifications">
          {tabs.map((tab) => (
            <button type="button" role="tab" aria-selected={tab.id === currentTab.id} className={tab.id === currentTab.id ? 'is-active' : ''} onClick={() => setActiveTab(tab.id)} key={tab.id}>{tab.label}</button>
          ))}
        </div>
      )}
      <div className="react-notification-list">
        {loading && <div className="react-notification-state" role="status"><span className="react-spinner" /><p>Calcul des alertes actives…</p></div>}
        {!loading && error && <div className="react-notification-state react-notification-state--error" role="alert"><AppIcon name="alert" size={20} /><p>{error}</p></div>}
        {showList && !alerts.length && <div className="react-notification-state react-notification-state--empty"><AppIcon name="check" size={23} /><div><strong>Aucune alerte active</strong><p>Le sprint ne présente aucune situation nécessitant une attention particulière.</p></div></div>}
        {showList && alerts.length > 0 && !visibleAlerts.length && <div className="react-notification-state"><p>Aucune notification dans cette catégorie.</p></div>}
        {showList && visibleAlerts.map((notification) => (
          <NotificationItem notification={notification} read={readIds.has(notification.id)} onSelect={onSelect} key={notification.id} />
        ))}
      </div>
      <footer><button type="button" onClick={() => onNavigate('analysis')}>Voir l’analyse <AppIcon name="arrowRight" size={15} /></button></footer>
    </section>
  );
}

export default NotificationPanel;
