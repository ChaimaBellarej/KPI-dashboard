import AppIcon from '../AppIcon';

function DashboardEmpty({ onRetry }) {
  return (
    <section className="react-dashboard-state">
      <span className="react-state-icon" aria-hidden="true"><AppIcon name="info" size={20} /></span>
      <div><h2>Aucune donnée disponible</h2><p>Aucun Epic ou sprint exploitable n’a été retourné.</p></div>
      <button type="button" onClick={onRetry}>Recharger</button>
    </section>
  );
}

export default DashboardEmpty;
