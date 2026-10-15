import {
  chartCardClass,
  chartEyebrowClass,
  chartHeadingClass,
  chartMetaClass,
  chartTitleClass,
} from './chartClasses';

const statusTones = Object.freeze({
  todo: 'bg-[#b9bfba]',
  progress: 'bg-[#6687c5]',
  testing: 'bg-[#9273b8]',
  done: 'bg-brand',
  blocked: 'bg-[#e05252]',
});

function StatusChart({ statuses, totalTickets, scopeLabel }) {
  let offset = 0;
  const segments = statuses.map((status) => {
    const share = totalTickets ? (status.count / totalTickets) * 100 : 0;
    const segment = { ...status, share, offset };
    offset += share;
    return segment;
  });

  return (
    <article className={chartCardClass}>
      <header className={chartHeadingClass}>
        <div><span className={chartEyebrowClass}>Workflow</span><h3 className={chartTitleClass}>Répartition des tickets</h3></div>
        <strong className={chartMetaClass}>{scopeLabel}</strong>
      </header>
      <div className={`react-status-chart mt-4 grid grid-cols-[104px_minmax(0,1fr)] items-center gap-section max-[700px]:grid-cols-1 max-[700px]:justify-items-center${totalTickets ? '' : ' is-empty'}`}>
        <div className="react-status-donut relative size-[104px]">
          <svg className="size-full -rotate-90" viewBox="0 0 42 42" role="img" aria-label={`Répartition de ${totalTickets} ticket${totalTickets > 1 ? 's' : ''}`}>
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
          <div className="absolute inset-0 grid place-content-center text-center pointer-events-none"><strong className="text-[22px] leading-none">{totalTickets}</strong><span className="mt-[3px] text-muted text-[9px]">{totalTickets > 1 ? 'tickets' : 'ticket'}</span></div>
        </div>
        <div className="react-status-legend grid grid-cols-2 gap-[6px] max-[700px]:w-full">
          {segments.map((status) => {
            const roundedShare = totalTickets ? Math.round(status.share) : 0;
            return (
              <span className="min-w-0 min-h-[34px] grid grid-cols-[7px_minmax(0,1fr)_auto] items-center gap-[6px] py-[6px] px-[7px] rounded-compact bg-background" title={`${status.label} : ${status.count} (${roundedShare} %)`} key={status.key}>
                <i className={`size-[7px] shrink-0 rounded-full ${statusTones[status.tone] || statusTones.todo}`} />
                <small className="overflow-hidden text-muted text-[8.5px] text-ellipsis whitespace-nowrap">{status.label}</small>
                <strong className="text-[10px]">{status.count}</strong>
                <em className="col-[2/-1] text-subtle text-[8px] not-italic">{roundedShare} %</em>
              </span>
            );
          })}
        </div>
      </div>
      {!totalTickets && <p className="react-chart-empty mt-3 mb-0 text-subtle text-[9.5px] text-center">Aucun ticket pour les filtres actifs.</p>}
    </article>
  );
}

export default StatusChart;
