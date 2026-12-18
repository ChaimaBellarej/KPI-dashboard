import '../../shared/kpiCalculator.js';
import '../../shared/kpiThresholdRules.js';
import '../../services/kpiThresholdService.js';
import '../../services/sprintKpiService.js';
import '../../services/performanceKpiService.js';

function getPerformanceService() {
  const service = globalThis.PerformanceKpiService;
  if (!service?.getSprintPlatformMetrics || !service?.aggregateMetrics) {
    throw new Error('Le service KPI partagé est indisponible.');
  }
  return service;
}

function calculateDashboardMetrics(data, context) {
  const selectedIds = new Set(context.sprintIds.map(String));
  const selectedSprints = data.sprints.filter((sprint) => selectedIds.has(String(sprint.id)));
  const safeSprints = selectedSprints.length ? selectedSprints : data.sprints.slice(0, 1);
  const selectedEpic = data.epics.find((epic) => String(epic.id) === String(context.epicId)) || data.epics[0] || null;
  const service = getPerformanceService();
  const metricOptions = {
    epicId: selectedEpic?.id || null,
    strictEpic: data.source === 'jira',
    strictSprint: data.source === 'jira',
    emptyCompletionAsZero: data.source !== 'jira',
  };
  const metricSets = safeSprints.map((sprint) => service.getSprintPlatformMetrics(data, sprint, metricOptions));
  const platformKpis = Object.freeze({
    All: service.aggregateMetrics(metricSets.map((metrics) => metrics.All), 'All'),
    Web: service.aggregateMetrics(metricSets.map((metrics) => metrics.Web), 'Web'),
    Mobile: service.aggregateMetrics(metricSets.map((metrics) => metrics.Mobile), 'Mobile'),
  });
  const kpis = platformKpis[context.scope] || platformKpis.All;
  const oldestSprint = safeSprints.at(-1);
  const oldestIndex = data.sprints.findIndex((sprint) => String(sprint.id) === String(oldestSprint?.id));
  const previousSprints = oldestIndex >= 0
    ? data.sprints.slice(oldestIndex + 1, oldestIndex + 1 + safeSprints.length)
    : [];
  const previousMetricSets = previousSprints.map((sprint) => service.getSprintPlatformMetrics(data, sprint, metricOptions));
  const previousPlatformKpis = previousMetricSets.length ? Object.freeze({
    All: service.aggregateMetrics(previousMetricSets.map((metrics) => metrics.All), 'All'),
    Web: service.aggregateMetrics(previousMetricSets.map((metrics) => metrics.Web), 'Web'),
    Mobile: service.aggregateMetrics(previousMetricSets.map((metrics) => metrics.Mobile), 'Mobile'),
  }) : platformKpis;
  const previousKpis = previousPlatformKpis[context.scope] || previousPlatformKpis.All;
  const includesCurrentSprint = safeSprints.some((sprint) => String(sprint.id) === String(data.currentSprint?.id));
  const summary = Object.freeze({
    totalTickets: kpis.totalTickets,
    totalBugs: kpis.openBugs + kpis.fixedBugs,
    plannedStoryPoints: kpis.plannedStoryPoints,
    deliveredStoryPoints: kpis.deliveredStoryPoints,
    selectedSprints: Object.freeze(safeSprints),
  });

  return Object.freeze({
    source: data.source,
    kpis,
    platformKpis,
    previousKpis,
    previousPlatformKpis,
    previousSprints: Object.freeze(previousSprints),
    summary,
    selectedEpic,
    selectedSprints: Object.freeze(safeSprints),
    isCurrentSprint: includesCurrentSprint
      && (data.source !== 'jira' || data.currentSprint?.state === 'active'),
    daysRemaining: includesCurrentSprint
      && data.currentSprint?.daysRemaining !== null
      && data.currentSprint?.daysRemaining !== undefined
      && Number.isFinite(Number(data.currentSprint.daysRemaining))
      ? Number(data.currentSprint.daysRemaining)
      : null,
  });
}

export { calculateDashboardMetrics };
