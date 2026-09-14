import AppIcon from '../AppIcon';

function DashboardError({ message, onRetry }) {
  return (
    <section className="react-dashboard-state react-dashboard-state--error" role="alert">
      <span className="react-state-icon react-state-icon--error" aria-hidden="true"><AppIcon name="alert" size={20} /></span>
      <div><h2>Source de données indisponible</h2><p>{message}</p></div>
      <button type="button" onClick={onRetry}>Réessayer</button>
    </section>
  );
}

export default DashboardError;
