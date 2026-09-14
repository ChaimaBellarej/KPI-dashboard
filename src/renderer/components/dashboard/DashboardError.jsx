function DashboardError({ message, onRetry }) {
  return (
    <section className="react-dashboard-state react-dashboard-state--error" role="alert">
      <div><h2>Source de données indisponible</h2><p>{message}</p></div>
      <button type="button" onClick={onRetry}>Réessayer</button>
    </section>
  );
}

export default DashboardError;
