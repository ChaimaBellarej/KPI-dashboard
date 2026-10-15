import AppIcon from '../AppIcon';

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function normalizeSprintState(value) {
  const state = String(value || '').trim();
  const normalized = state.toLowerCase();
  if (normalized === 'active') return 'En cours';
  if (normalized === 'closed' || normalized === 'complete' || normalized === 'completed') return 'Terminé';
  if (normalized === 'future') return 'À venir';
  return state || null;
}

function getSprintPeriod(sprints) {
  const starts = sprints.map((sprint) => sprint.startDate).filter(Boolean).sort();
  const ends = sprints.map((sprint) => sprint.endDate).filter(Boolean).sort();
  const start = formatDate(starts[0]);
  const end = formatDate(ends.at(-1));
  if (start && end) return `${start} → ${end}`;
  if (start) return `À partir du ${start}`;
  if (end) return `Jusqu’au ${end}`;
  return 'Dates non renseignées';
}

function getSprintDuration(sprints) {
  const starts = sprints.map((sprint) => new Date(sprint.startDate)).filter((date) => !Number.isNaN(date.getTime()));
  const ends = sprints.map((sprint) => new Date(sprint.endDate)).filter((date) => !Number.isNaN(date.getTime()));
  if (!starts.length || !ends.length) return null;
  const start = Math.min(...starts.map((date) => date.getTime()));
  const end = Math.max(...ends.map((date) => date.getTime()));
  const weeks = Math.max(1, Math.ceil((end - start) / (7 * 24 * 60 * 60 * 1000)));
  return `${weeks} semaine${weeks > 1 ? 's' : ''}`;
}

function getSprintTone(sprint) {
  const state = normalizeSprintState(sprint.status || sprint.state);
  if (state === 'En cours') return { state, tone: 'warning' };
  if (state === 'Terminé') return { state, tone: 'positive' };
  if (state === 'À venir') return { state, tone: 'neutral' };
  return { state: state || 'État non renseigné', tone: 'neutral' };
}

const sprintTag = 'max-w-full inline-flex items-center gap-[7px] overflow-hidden py-[6px] px-[12px] border rounded-pill text-label leading-none whitespace-nowrap';
const sprintTones = Object.freeze({
  positive: 'border-[#cfe5bd] bg-[#f7fbf3] text-[#285f04]',
  warning: 'border-[#e5dfb9] bg-[#fbfcf6] text-[#765d0b]',
  neutral: 'border-border bg-[#f8faf6] text-muted',
});
const contextPanel = 'react-dashboard-context overflow-hidden p-[20px] border border-[#dce9d1] rounded-app-panel bg-surface shadow-app-panel max-[900px]:p-[18px] max-[620px]:p-[15px]';
const contextFact = 'min-w-0 min-h-[84px] grid content-center gap-[5px] p-[14px] border border-[#dce9d1] rounded-[14px] bg-[#f8fbf5]';
const contextFactLabel = 'flex items-center gap-[7px] text-muted text-secondary font-[650]';
const contextFactValue = 'm-0 break-words text-foreground text-[14px] font-bold leading-[1.3]';
const factIcon = 'shrink-0 text-[#4a9d08]';

function DashboardContextBanner({ data, context, metrics, synchronizedAt }) {
  const epic = metrics.selectedEpic
    || data.epics.find((item) => String(item.id) === String(context.epicId))
    || null;
  const sprints = metrics.selectedSprints;
  const sprintNames = sprints.map((sprint) => sprint.name || sprint.id).filter(Boolean);
  const sprintLabel = sprintNames.length === 1
    ? sprintNames[0]
    : `${sprintNames.length} sprints sélectionnés`;
  const projectName = data.project?.name || data.project?.key || 'Projet non renseigné';
  const projectKey = data.project?.key || data.project?.id || null;
  const epicLabel = epic ? `${epic.key || epic.id}${epic.name ? ` · ${epic.name}` : ''}` : 'Epic non renseigné';
  const scopeLabel = context.scope === 'All' ? 'Global' : context.scope;
  const sprintDuration = getSprintDuration(sprints);
  const lastRefresh = formatDateTime(synchronizedAt);

  return (
    <section className={contextPanel} aria-labelledby="react-dashboard-context-title">
      <div className="react-dashboard-context__main grid grid-cols-[46px_minmax(0,1fr)] items-start gap-[14px] max-[620px]:grid-cols-[42px_minmax(0,1fr)] max-[620px]:gap-control">
        <span className="size-[46px] grid place-items-center rounded-[13px] bg-brand-soft text-[#397708] max-[620px]:size-[42px]" aria-hidden="true"><AppIcon name="dashboard" size={20} /></span>
        <div className="min-w-0">
          <div className="react-dashboard-context__eyebrow flex flex-wrap items-center gap-[5px] text-[#287800] text-secondary font-extrabold tracking-[0.055em] uppercase">
            {projectKey && <span>{projectKey}</span>}
            {projectKey && <span aria-hidden="true">·</span>}
            <span>{scopeLabel}</span>
          </div>
          <h2 className="mt-[3px] mb-0 break-words text-[20px] leading-[1.18] tracking-[-0.025em] max-[620px]:text-section-title" id="react-dashboard-context-title">{sprintLabel}</h2>
          <p className="mt-[6px] mb-0 flex flex-wrap items-baseline gap-[7px] text-muted text-body leading-[1.4]"><strong className="text-[#287800] text-label tracking-[0.055em] uppercase">Epic</strong>{epicLabel}</p>
        </div>
      </div>

      <div className="react-dashboard-context__sprints mt-[14px] flex flex-wrap items-center gap-[7px]" aria-label="Sprints sélectionnés">
        {sprints.map((sprint) => {
          const sprintTone = getSprintTone(sprint);
          return <span className={`${sprintTag} ${sprintTones[sprintTone.tone] || sprintTones.neutral}`} key={sprint.id}><i className="size-[8px] shrink-0 rounded-full bg-current" aria-hidden="true" /><strong className="overflow-hidden text-ellipsis">{sprint.name || sprint.id}</strong><small className="text-badge">{sprintTone.state}</small></span>;
        })}
      </div>

      <dl className="react-dashboard-context__facts grid grid-cols-[1.15fr_1.3fr_0.65fr_0.58fr] gap-control m-0 mt-[17px] max-[1000px]:grid-cols-2 max-[620px]:grid-cols-1">
        <div className={contextFact}><dt className={contextFactLabel}><AppIcon className={factIcon} name="folder" size={16} />Projet</dt><dd className={contextFactValue}>{projectName}</dd></div>
        <div className={contextFact}><dt className={contextFactLabel}><AppIcon className={factIcon} name="calendar" size={16} />Période</dt><dd className={contextFactValue}>{getSprintPeriod(sprints)}</dd>{sprintDuration && <small className="text-muted text-small">{sprintDuration}</small>}</div>
        <div className={contextFact}><dt className={contextFactLabel}><AppIcon className={factIcon} name="web" size={16} />Périmètre</dt><dd className={contextFactValue}>{scopeLabel}</dd></div>
        <div className={`${contextFact} bg-[#eaf5df]`} title={lastRefresh ? `Dernière actualisation : ${lastRefresh}` : undefined}><dt className={`${contextFactLabel} text-[#397708]`}><AppIcon className={factIcon} name="ticket" size={16} />Tickets</dt><dd className="m-0 text-[#285f04] text-[24px] font-bold leading-none">{metrics.kpis.totalTickets}</dd></div>
      </dl>
    </section>
  );
}

export default DashboardContextBanner;
