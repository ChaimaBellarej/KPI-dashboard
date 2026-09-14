function StatusChart({ statuses, totalTickets, scopeLabel }) {
  let offset = 0;
  const segments = statuses.map((status) => {
    const share = totalTickets ? (status.count / totalTickets) * 100 : 0;
    const segment = { ...status, share, offset };
    offset += share;
    return segment;
  });

  return (
    <article className="react-chart-card">
      <header className="react-chart-card__heading">
        <div><span>Workflow</span><h3>Répartition des tickets</h3></div>
        <strong>{scopeLabel}</strong>
      </header>
      <div className={`react-status-chart${totalTickets ? '' : ' is-empty'}`}>
        <div className="react-status-donut">
          <svg viewBox="0 0 42 42" role="img" aria-label={`Répartition de ${totalTickets} ticket${totalTickets > 1 ? 's' : ''}`}>
            <circle className="react-status-donut__track" cx="21" cy="21" r="15.9155" />
            {segments.filter((segment) => segment.count > 0).map((segment) => (
              <circle
                className={`react-status-donut__segment is-${segment.tone}`}
                cx="21"
                cy="21"
                r="15.9155"
                strokeDasharray={`${segment.share} ${100 - segment.share}`}
                strokeDashoffset={-segment.offset}
                key={segment.key}
              >
                <title>{segment.label} : {segment.count}</title>
              </circle>
            ))}
          </svg>
          <div><strong>{totalTickets}</strong><span>{totalTickets > 1 ? 'tickets' : 'ticket'}</span></div>
        </div>
        <div className="react-status-legend">
          {segments.map((status) => {
            const roundedShare = totalTickets ? Math.round(status.share) : 0;
            return (
              <span title={`${status.label} : ${status.count} (${roundedShare} %)`} key={status.key}>
                <i className={`is-${status.tone}`} />
                <small>{status.label}</small>
                <strong>{status.count}</strong>
                <em>{roundedShare} %</em>
              </span>
            );
          })}
        </div>
      </div>
      {!totalTickets && <p className="react-chart-empty">Aucun ticket pour les filtres actifs.</p>}
    </article>
  );
}

export default StatusChart;
