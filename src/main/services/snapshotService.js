const { getDataMode } = require('../config/dataSourceConfig');
const dataProvider = require('../providers/dataProvider');
const kpiSettingsService = require('./kpiSettingsService');
const snapshotRepository = require('../repositories/snapshotRepository');
const kpiCalculator = require('../../shared/kpiCalculator');
const kpiHistoryCalculator = require('../../shared/kpiHistoryCalculator');
const burndownCalculator = require('../../shared/burndownCalculator');

function createSnapshotError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function normalizeScope(value) {
  const scope = String(value || '').trim().toLowerCase();
  if (scope === 'all' || scope === 'global') return Object.freeze({ database: 'Global', platform: 'All' });
  if (scope === 'web') return Object.freeze({ database: 'Web', platform: 'Web' });
  if (scope === 'mobile') return Object.freeze({ database: 'Mobile', platform: 'Mobile' });
  throw createSnapshotError('SNAPSHOT_SCOPE_INVALID', 'Le périmètre du snapshot est invalide.');
}

function sum(items, selector) {
  return items.reduce((total, item) => total + Number(selector(item) || 0), 0);
}

function createGithubMetrics(tickets, available) {
  if (!available) {
    return Object.freeze({
      authoredCommitCount: null,
      mergeCommitCount: null,
      pullRequestCount: null,
      mergedPullRequestCount: null,
      reviewCount: null,
      approvalCount: null,
    });
  }
  return Object.freeze({
    authoredCommitCount: sum(tickets, (ticket) => ticket.github?.authoredCommitCount),
    mergeCommitCount: sum(tickets, (ticket) => ticket.github?.mergeCommitCount),
    pullRequestCount: sum(tickets, (ticket) => ticket.github?.pullRequestCount),
    mergedPullRequestCount: sum(tickets, (ticket) => ticket.github?.mergedPullRequestCount),
    reviewCount: sum(tickets, (ticket) => ticket.github?.reviewCount),
    approvalCount: sum(tickets, (ticket) => ticket.github?.approvalCount),
  });
}

function validateContext(data, requestedContext) {
  const projectKey = String(data.project?.key || data.project?.id || '').trim().toUpperCase();
  const requestedProjectKey = String(requestedContext?.projectKey || '').trim().toUpperCase();
  if (!projectKey || requestedProjectKey !== projectKey) {
    throw createSnapshotError('SNAPSHOT_PROJECT_INVALID', 'Le projet demandé ne correspond pas aux données réelles chargées.');
  }

  const epicKey = requestedContext.epicKey
    ? String(requestedContext.epicKey).trim().toUpperCase()
    : null;
  if (epicKey && !data.epics.some((epic) => String(epic.key || epic.id).toUpperCase() === epicKey)) {
    throw createSnapshotError('SNAPSHOT_EPIC_INVALID', "L'Epic demandé n'existe pas dans les données réelles chargées.");
  }

  const requestedSprintIds = [...new Set(
    (Array.isArray(requestedContext.sprintIds) ? requestedContext.sprintIds : [])
      .map(String)
      .filter(Boolean),
  )];
  if (!requestedSprintIds.length) {
    throw createSnapshotError('SNAPSHOT_SPRINT_MISSING', 'Aucun sprint réel n’a été sélectionné.');
  }
  const sprints = requestedSprintIds.map((sprintId) => data.sprints.find((sprint) => String(sprint.id) === sprintId));
  if (sprints.some((sprint) => !sprint)) {
    throw createSnapshotError('SNAPSHOT_SPRINT_INVALID', 'Un sprint demandé est absent des données réelles chargées.');
  }

  return Object.freeze({
    projectKey,
    projectName: data.project?.name || null,
    epicKey,
    sprints: Object.freeze(sprints),
    scope: normalizeScope(requestedContext.scope),
  });
}

function createKpis(data, sprint, context) {
  const options = { epicId: context.epicKey, strictEpic: true, strictSprint: true };
  const metric = kpiCalculator.calculateSprint(
    sprint,
    data.tickets,
    data.bugs,
    context.scope.platform,
    options,
  );
  const scopedTickets = kpiCalculator.selectScopedItems(
    data.tickets,
    sprint.id,
    context.scope.platform,
    options,
  );
  return Object.freeze({
    velocity: metric.velocity,
    completionRate: metric.completionRate,
    plannedStoryPoints: metric.plannedStoryPoints,
    deliveredStoryPoints: metric.deliveredStoryPoints,
    remainingStoryPoints: metric.remainingStoryPoints,
    ticketsToDo: metric.ticketsToDo,
    ticketsInProgress: metric.ticketsInProgress,
    ticketsTesting: metric.ticketsTesting,
    ticketsDone: metric.ticketsDone,
    ticketsBlocked: metric.ticketsBlocked,
    totalTickets: metric.totalTickets,
    blockageRate: kpiCalculator.calculateBlockage(metric.ticketsBlocked, metric.totalTickets, { requireTickets: true }),
    openBugs: metric.openBugs,
    criticalBugs: metric.criticalBugs,
    fixedBugs: metric.fixedBugs,
    qualityRate: kpiCalculator.calculateQuality(metric.openBugs, metric.totalTickets, { requireTickets: true }),
    reliabilityRate: kpiCalculator.calculateDeliveryReliability(metric),
    ...createGithubMetrics(scopedTickets, data.capabilities?.github === true),
  });
}

async function createHistoryForSnapshot(snapshot) {
  if (!snapshot) return kpiHistoryCalculator.createHistory(null, null);
  const previous = await snapshotRepository.getPreviousSnapshot({
    projectKey: snapshot.projectKey,
    epicKey: snapshot.epicKey,
    sprintId: snapshot.sprintId,
    scope: snapshot.scope,
  }, snapshot.sprintSnapshotId);
  return kpiHistoryCalculator.createHistory(snapshot, previous);
}

async function getBurndownData(context, sprint, loadSnapshots = snapshotRepository.getBurndownSnapshots) {
  if (context.sprints.length !== 1) return burndownCalculator.unavailable('multiple_sprints');
  try {
    const snapshots = await loadSnapshots({
      projectKey: context.projectKey,
      epicKey: context.epicKey,
      sprintId: String(sprint.id),
      scope: context.scope.database,
    });
    return burndownCalculator.forSelection([sprint.id], snapshots, sprint);
  } catch {
    return burndownCalculator.unavailable('sql_unavailable');
  }
}

async function getSnapshotHistory(requestedContext) {
  if (getDataMode() === 'mock') {
    return Object.freeze({
      mode: 'mock',
      history: null,
      histories: Object.freeze([]),
      available: false,
      burndown: null,
    });
  }

  const data = dataProvider.getLatestDashboardData();
  if (!data || data.source !== 'jira') {
    throw createSnapshotError('SNAPSHOT_REAL_DATA_MISSING', 'Aucune donnée Jira/GitHub réelle n’est disponible pour l’historique.');
  }

  const context = validateContext(data, requestedContext);
  const histories = [];
  let burndown = burndownCalculator.unavailable('multiple_sprints');
  try {
    for (const sprint of context.sprints) {
      const current = await snapshotRepository.getLatestSnapshot({
        projectKey: context.projectKey,
        epicKey: context.epicKey,
        sprintId: String(sprint.id),
        scope: context.scope.database,
      });
      histories.push(await createHistoryForSnapshot(current));
    }
    burndown = await getBurndownData(context, context.sprints[0]);
  } catch {
    return Object.freeze({
      mode: 'real',
      history: null,
      histories: Object.freeze([]),
      available: false,
      burndown: burndownCalculator.unavailable('sql_unavailable'),
    });
  }

  return Object.freeze({
    mode: 'real',
    history: histories.length === 1 ? histories[0] : null,
    histories: Object.freeze(histories),
    available: histories.some((item) => Boolean(item.current)),
    burndown,
  });
}

async function captureSnapshots(requestedContext) {
  if (getDataMode() === 'mock') {
    return Object.freeze({ mode: 'mock', saved: Object.freeze([]), deduplicatedCount: 0 });
  }

  const data = dataProvider.getLatestDashboardData();
  if (!data || data.source !== 'jira') {
    throw createSnapshotError('SNAPSHOT_REAL_DATA_MISSING', 'Aucune donnée Jira/GitHub réelle n’est disponible pour le snapshot.');
  }

  const context = validateContext(data, requestedContext);
  const settings = await kpiSettingsService.getKpiSettings(context.projectKey);
  if (!settings.versionId) {
    throw createSnapshotError('SNAPSHOT_SETTINGS_MISSING', 'Aucune version active des paramètres KPI n’est disponible.');
  }

  const saved = [];
  for (const sprint of context.sprints) {
    const kpis = createKpis(data, sprint, context);
    saved.push(await snapshotRepository.saveSnapshot({
      kpiSettingsId: settings.versionId,
      projectKey: context.projectKey,
      projectName: context.projectName,
      epicKey: context.epicKey,
      sprintId: String(sprint.id),
      sprintName: sprint.name || null,
      scope: context.scope.database,
    }, kpis));
  }

  const histories = [];
  for (const snapshot of saved) histories.push(await createHistoryForSnapshot(snapshot));
  const burndown = await getBurndownData(context, context.sprints[0]);

  return Object.freeze({
    mode: 'real',
    saved: Object.freeze(saved),
    deduplicatedCount: saved.filter((snapshot) => snapshot.deduplicated).length,
    history: histories.length === 1 ? histories[0] : null,
    histories: Object.freeze(histories),
    burndown,
  });
}

module.exports = Object.freeze({ captureSnapshots, getSnapshotHistory, getBurndownData });
