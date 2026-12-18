import { useCallback, useState } from 'react';
import AlertCard from './AlertCard';
import AlertDetailsDialog from './AlertDetailsDialog';
import { presentDeadlineAlerts } from '../../../services/deadlinePresentation';

const alertCountBadge = 'min-w-[28px] h-[28px] inline-grid place-items-center rounded-compact bg-[#fff2f2] text-[#c73838] text-button';
const alertsPanel = 'react-dashboard-alerts p-section border border-border rounded-app-panel bg-surface shadow-app-panel';
const alertsEyebrow = 'text-[#4a8f0d] text-label font-[750] tracking-[0.08em] uppercase';
const alertsTitle = 'mt-[4px] mb-0 text-section-title tracking-[-0.015em]';
const alertsCopy = 'mt-[5px] mb-0 text-muted text-secondary';

function DashboardAlerts({ alerts, evaluationAvailable = false, metrics }) {
  const displayedAlerts = presentDeadlineAlerts(alerts, metrics);
  const [activeAlert, setActiveAlert] = useState(null);
  const closeAlert = useCallback(() => setActiveAlert(null), []);

  if (!alerts.length) {
    return (
      <section className={`${alertsPanel} react-dashboard-alerts--empty flex items-center justify-between gap-5 max-[700px]:items-start max-[700px]:flex-col`}>
        <div><span className={alertsEyebrow}>Priorités</span><h2 className={alertsTitle}>{evaluationAvailable ? 'Aucune alerte active' : 'Données insuffisantes pour évaluer ce contexte'}</h2></div>
        <p className={alertsCopy}>{evaluationAvailable ? 'Les indicateurs du périmètre sélectionné ne nécessitent aucune action immédiate.' : 'Un ou plusieurs indicateurs essentiels sont indisponibles. L’absence d’alerte ne permet pas de conclure.'}</p>
      </section>
    );
  }

  return (
    <section className={alertsPanel} aria-labelledby="react-dashboard-alerts-title">
      <header className="mb-content flex items-start justify-between gap-section">
        <div><span className={alertsEyebrow}>À traiter</span><h2 className={alertsTitle} id="react-dashboard-alerts-title">Priorités du sprint</h2><p className={alertsCopy}>Trois actions maximum, classées par urgence.</p></div>
        <strong className={alertCountBadge}>{alerts.length}</strong>
      </header>
      <div className="react-dashboard-alerts__list grid gap-compact">
        {displayedAlerts.map((alert) => <AlertCard alert={alert} key={alert.id} onOpen={setActiveAlert} />)}
      </div>
      {activeAlert && <AlertDetailsDialog alert={activeAlert} onClose={closeAlert} />}
    </section>
  );
}

export default DashboardAlerts;
