function DashboardLoading() {
  return (
    <section className="react-dashboard-state" role="status">
      <span className="react-spinner" aria-hidden="true" />
      <div><h2>Chargement du Dashboard</h2><p>Récupération des données de pilotage.</p></div>
    </section>
  );
}

export default DashboardLoading;
