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

function getSprintState(sprints) {
  const states = [...new Set(sprints
    .map((sprint) => normalizeSprintState(sprint.status || sprint.state))
    .filter(Boolean))];
  if (!states.length) return { label: 'État non renseigné', tone: 'neutral' };
  const label = states.join(' · ');
  if (states.includes('En cours')) return { label, tone: 'positive' };
  if (states.includes('À venir')) return { label, tone: 'warning' };
  return { label, tone: 'neutral' };
}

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
  const sprintState = getSprintState(sprints);
  const lastRefresh = formatDateTime(synchronizedAt);

  return (
    <section className="react-dashboard-context" aria-labelledby="react-dashboard-context-title">
      <div className="react-dashboard-context__main">
        <div className="react-dashboard-context__eyebrow">
          {projectKey && <span>{projectKey}</span>}
          <span>{scopeLabel}</span>
        </div>
        <h2 id="react-dashboard-context-title">{sprintLabel}</h2>
        <p><strong>Epic</strong>{epicLabel}</p>
        {sprintNames.length > 1 && (
          <div className="react-dashboard-context__sprints" aria-label="Sprints sélectionnés">
            {sprints.map((sprint) => <span key={sprint.id}>{sprint.name || sprint.id}</span>)}
          </div>
        )}
      </div>

      <span className={`react-dashboard-context__state react-dashboard-context__state--${sprintState.tone}`}>
        <i aria-hidden="true" />{sprintState.label}
      </span>

      <dl className="react-dashboard-context__facts">
        <div><dt>Projet</dt><dd>{projectName}</dd></div>
        <div><dt>Période</dt><dd>{getSprintPeriod(sprints)}</dd></div>
        <div><dt>Périmètre</dt><dd>{scopeLabel}</dd></div>
        <div><dt>Tickets</dt><dd>{metrics.kpis.totalTickets}</dd></div>
        {lastRefresh && <div><dt>Dernière actualisation</dt><dd>{lastRefresh}</dd></div>}
      </dl>
    </section>
  );
}

export default DashboardContextBanner;
