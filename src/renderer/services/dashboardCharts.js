const statusDefinitions = Object.freeze([
  Object.freeze({ key: 'ticketsToDo', label: 'To Do', tone: 'todo' }),
  Object.freeze({ key: 'ticketsInProgress', label: 'En cours', tone: 'progress' }),
  Object.freeze({ key: 'ticketsTesting', label: 'Testing', tone: 'testing' }),
  Object.freeze({ key: 'ticketsDone', label: 'Done', tone: 'done' }),
  Object.freeze({ key: 'ticketsBlocked', label: 'Bloqués', tone: 'blocked' }),
]);

function number(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function numberOrNull(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : null;
}

function buildDashboardCharts(metrics, scope) {
  const statuses = statusDefinitions.map((definition) => Object.freeze({
    ...definition,
    count: number(metrics.kpis[definition.key]),
  }));
  const totalTickets = statuses.reduce((total, status) => total + status.count, 0);
  const platformNames = scope === 'All' ? ['Web', 'Mobile'] : [scope];
  const platforms = platformNames.map((name) => {
    const values = metrics.platformKpis[name];
    return Object.freeze({
      name,
      completionRate: numberOrNull(values?.completionRate),
      plannedStoryPoints: numberOrNull(values?.plannedStoryPoints),
      deliveredStoryPoints: numberOrNull(values?.deliveredStoryPoints),
      storyPointsStatus: values?.storyPointsStatus || (values?.storyPointsComplete === false ? 'unavailable' : 'complete'),
      totalTickets: number(values?.totalTickets),
    });
  });

  return Object.freeze({
    scope,
    scopeLabel: scope === 'All' ? 'Global' : scope,
    sprintCount: metrics.selectedSprints.length,
    selectedSprint: metrics.selectedSprints.length === 1 ? metrics.selectedSprints[0] : null,
    platforms: Object.freeze(platforms),
    statuses: Object.freeze(statuses),
    totalTickets,
  });
}

export { buildDashboardCharts };
