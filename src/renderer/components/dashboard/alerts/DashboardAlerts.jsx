import { useCallback, useState } from 'react';
import AlertCard from './AlertCard';
import AlertDetailsDialog from './AlertDetailsDialog';

function DashboardAlerts({ alerts }) {
  const [activeAlert, setActiveAlert] = useState(null);
  const closeAlert = useCallback(() => setActiveAlert(null), []);

  if (!alerts.length) {
    return (
      <section className="react-dashboard-alerts react-dashboard-alerts--empty">
        <div><span>Priorités</span><h2>Aucune alerte active</h2></div>
        <p>Les indicateurs du périmètre sélectionné ne nécessitent aucune action immédiate.</p>
      </section>
    );
  }

  return (
    <section className="react-dashboard-alerts" aria-labelledby="react-dashboard-alerts-title">
      <header>
        <div><span>À traiter</span><h2 id="react-dashboard-alerts-title">Priorités du sprint</h2><p>Trois actions maximum, classées par urgence.</p></div>
        <strong>{alerts.length}</strong>
      </header>
      <div className="react-dashboard-alerts__list">
        {alerts.map((alert) => <AlertCard alert={alert} key={alert.id} onOpen={setActiveAlert} />)}
      </div>
      {activeAlert && <AlertDetailsDialog alert={activeAlert} onClose={closeAlert} />}
    </section>
  );
}

export default DashboardAlerts;
