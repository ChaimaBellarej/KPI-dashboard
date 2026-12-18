import AppIcon from '../AppIcon';

function parseSprintDate(value) {
  if (!(value instanceof Date) && (typeof value !== 'string' || !value.trim())) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  // JavaScript silently rolls ISO dates such as February 30 into the next month.
  const calendarDay = typeof value === 'string' ? value.trim().match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/)?.[1] : null;
  if (calendarDay && new Date(`${calendarDay}T00:00:00Z`).toISOString().slice(0, 10) !== calendarDay) return null;
  return date;
}

function formatDate(value) {
  const date = parseSprintDate(value);
  if (!date) return null;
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
  // Do not present the dates of only some sprints as the full selection period.
  if (sprints.length > 1 && !getSprintDuration(sprints)) return 'Dates non renseignées';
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
  const dates = sprints.map((sprint) => ({
    start: parseSprintDate(sprint.startDate),
    end: parseSprintDate(sprint.endDate),
  }));
  if (!dates.length || dates.some(({ start, end }) => !start || !end || end < start)) return null;
  const start = Math.min(...dates.map(({ start }) => start.getTime()));
  const end = Math.max(...dates.map(({ end }) => end.getTime()));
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

const statusPill = 'inline-flex items-center gap-[5px] py-[3px] px-[8px] border rounded-pill text-badge font-bold leading-none whitespace-nowrap normal-case tracking-normal';
const sprintTones = Object.freeze({
  positive: 'border-[#cfe5bd] bg-[#f7fbf3] text-[#285f04]',
  warning: 'border-[#e5dfb9] bg-[#fbfcf6] text-[#765d0b]',
  neutral: 'border-border bg-[#f8faf6] text-muted',
});
const contextPanel = 'react-dashboard-context overflow-hidden p-[20px] border border-[#dce9d1] rounded-app-panel bg-surface shadow-app-panel flex items-center justify-between gap-[24px] max-[1000px]:flex-col max-[1000px]:items-stretch max-[900px]:p-[18px] max-[620px]:p-[15px]';
const contextFacts = 'react-dashboard-context__facts min-w-0 flex-[1.7_1_0] grid grid-cols-[minmax(0,1.15fr)_minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,0.6fr)] m-0 border border-border rounded-[16px] bg-[#f7f9f5] max-[1000px]:flex-none max-[1000px]:grid-cols-2 max-[620px]:grid-cols-1';
const contextFact = 'min-w-0 content-start grid gap-[8px] px-[18px] py-[15px] border-l border-border first:border-l-0 max-[1000px]:[&:nth-child(odd)]:border-l-0 max-[1000px]:[&:nth-child(n+3)]:border-t max-[620px]:border-l-0 max-[620px]:[&:nth-child(n+2)]:border-t';
const contextFactLabel = 'm-0 flex items-center gap-[7px] text-muted text-label font-bold tracking-[0.06em] uppercase leading-none';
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
  const sprintStates = sprints.map(getSprintTone);
  const sharedState = sprintStates.length && sprintStates.every((item) => item.state === sprintStates[0].state)
    ? sprintStates[0]
    : null;

  return (
    <section className={contextPanel} aria-labelledby="react-dashboard-context-title">
      <div className="react-dashboard-context__main min-w-0 flex-[1_1_0]">
        <div className="react-dashboard-context__eyebrow flex flex-wrap items-center gap-[5px] text-[#287800] text-secondary font-extrabold tracking-[0.055em] uppercase">
          {projectKey && <span>{projectKey}</span>}
          {projectKey && <span aria-hidden="true">·</span>}
          <span>{scopeLabel}</span>
          {sharedState && <span className={`${statusPill} ${sprintTones[sharedState.tone] || sprintTones.neutral} ml-[5px]`}><i className="size-[6px] shrink-0 rounded-full bg-current" aria-hidden="true" />{sharedState.state}</span>}
        </div>
        <h2 className="mt-[6px] mb-0 break-words text-[26px] leading-[1.15] tracking-[-0.03em] max-[620px]:text-[22px]" id="react-dashboard-context-title">{sprintLabel}</h2>
        <p className="mt-[8px] mb-0 flex flex-wrap items-baseline gap-[5px] text-muted text-body leading-[1.4]"><strong className="text-muted text-body font-normal">Epic ·</strong>{epicLabel}</p>
      </div>

      <dl className={contextFacts}>
        <div className={contextFact}><dt className={contextFactLabel}><AppIcon className={factIcon} name="folder" size={15} />Projet</dt><dd className={contextFactValue}>{projectName}</dd></div>
        <div className={contextFact}><dt className={contextFactLabel}><AppIcon className={factIcon} name="calendar" size={15} />Période</dt><dd className={contextFactValue}>{getSprintPeriod(sprints)}<small className="block mt-[3px] text-muted text-small font-normal">{sprintDuration || 'Durée indisponible'}</small></dd></div>
        <div className={contextFact}><dt className={contextFactLabel}><AppIcon className={factIcon} name="web" size={15} />Périmètre</dt><dd className={contextFactValue}>{scopeLabel}</dd></div>
        <div className={contextFact} title={lastRefresh ? `Dernière actualisation : ${lastRefresh}` : undefined}><dt className={contextFactLabel}><AppIcon className={factIcon} name="ticket" size={15} />Tickets</dt><dd className="m-0 text-[#285f04] text-[28px] font-bold leading-none">{metrics.kpis.totalTickets}</dd></div>
      </dl>
    </section>
  );
}

export default DashboardContextBanner;
