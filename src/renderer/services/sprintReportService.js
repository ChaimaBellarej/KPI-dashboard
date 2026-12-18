import '../../shared/kpiCalculator.js';
import { buildTeamMembers, buildScopedGithubSummary } from './teamMetrics';
import { exportSprintReport } from './electronApi';

function getCalculator() {
  const calculator = globalThis.KpiCalculator;
  if (!calculator?.selectScopedItems) throw new Error('Le calculateur KPI partagé est indisponible.');
  return calculator;
}

function numberOrNull(value) {
  return value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);
}

function sumAvailable(items, key) {
  const values = items.map((item) => numberOrNull(item?.[key])).filter((value) => value !== null);
  return values.length ? values.reduce((total, value) => total + value, 0) : null;
}

function compactAlert(alert) {
  return Object.freeze({
    title: alert.title || null,
    level: alert.toneLabel || alert.tone || null,
    reference: alert.reference || null,
    owner: alert.owner || null,
    cause: alert.cause || null,
    impact: alert.impact || null,
    recommendation: alert.action || null,
  });
}

function buildSprintReportModel({ data, context, metrics, cards, alerts }) {
  if (!data || !metrics || !Array.isArray(cards)) throw new Error('REPORT_DATA_UNAVAILABLE');
  if (context.sprintIds.length !== 1) throw new Error('REPORT_REQUIRES_SINGLE_SPRINT');

  const sprintId = String(context.sprintIds[0]);
  const sprint = metrics.selectedSprints.find((item) => String(item.id) === sprintId);
  if (!sprint) throw new Error('REPORT_SPRINT_UNAVAILABLE');

  const calculator = getCalculator();
  const selectionOptions = {
    epicId: metrics.selectedEpic?.id || null,
    strictEpic: data.source === 'jira',
    strictSprint: data.source === 'jira',
  };
  const tickets = calculator.selectScopedItems(data.tickets || [], sprint.id, context.scope, selectionOptions);
  const bugs = calculator.selectScopedItems(data.bugs || [], sprint.id, context.scope, selectionOptions);
  const members = buildTeamMembers(data, { ...context, sprintIds: [sprintId] });
  const collectiveGithub = data.source === 'jira' ? buildScopedGithubSummary(data, context) : null;
  const openBugs = bugs.filter((bug) => bug.status !== 'Closed');
  const reportAlerts = (alerts || []).map(compactAlert);

  return Object.freeze({
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: data.source || 'mock',
    context: Object.freeze({
      projectKey: data.project?.key || data.project?.id || null,
      projectName: data.project?.name || data.project?.key || 'Projet non renseigné',
      epicKey: metrics.selectedEpic?.key || metrics.selectedEpic?.id || null,
      epicName: metrics.selectedEpic?.name || null,
      sprintId: String(sprint.id),
      sprintName: sprint.name || String(sprint.id),
      sprintState: sprint.status || sprint.state || null,
      startDate: sprint.startDate || null,
      endDate: sprint.endDate || null,
      scope: context.scope === 'All' ? 'Global' : context.scope,
    }),
    kpis: Object.freeze(cards.map((card) => Object.freeze({
      id: card.id,
      label: card.label,
      value: card.value,
      unit: card.unit || '',
      status: card.status || null,
      statusTone: card.statusTone || 'neutral',
      caption: card.caption || null,
    }))),
    progress: Object.freeze({
      plannedStoryPoints: metrics.kpis.plannedStoryPoints,
      deliveredStoryPoints: metrics.kpis.deliveredStoryPoints,
      remainingStoryPoints: metrics.kpis.remainingStoryPoints,
      totalTickets: metrics.kpis.totalTickets,
      ticketsToDo: metrics.kpis.ticketsToDo,
      ticketsInProgress: metrics.kpis.ticketsInProgress,
      ticketsTesting: metrics.kpis.ticketsTesting,
      ticketsDone: metrics.kpis.ticketsDone,
      ticketsBlocked: metrics.kpis.ticketsBlocked,
    }),
    blockedTickets: Object.freeze(tickets
      .filter((ticket) => ticket.status === 'Blocked')
      .map((ticket) => Object.freeze({
        key: ticket.key || ticket.id || null,
        title: ticket.summary || ticket.title || null,
        assignee: ticket.assignee || null,
        priority: ticket.priority || null,
        storyPoints: numberOrNull(ticket.storyPoints ?? ticket.points),
      }))),
    bugs: Object.freeze({
      total: metrics.kpis.openBugs + metrics.kpis.fixedBugs,
      open: metrics.kpis.openBugs,
      fixed: metrics.kpis.fixedBugs,
      critical: metrics.kpis.criticalBugs,
      items: Object.freeze(openBugs.slice(0, 8).map((bug) => Object.freeze({
        key: bug.key || bug.id || null,
        title: bug.summary || bug.title || null,
        assignee: bug.assignee || null,
        priority: bug.priority || null,
        severity: bug.severity || null,
        status: bug.jiraStatus || bug.status || null,
      }))),
    }),
    team: Object.freeze(members.map((member) => Object.freeze({
      name: member.name,
      role: member.role || null,
      category: member.categoryLabel || null,
      tickets: numberOrNull(member.jiraAssignedTickets),
      completedTickets: numberOrNull(member.jiraCompletedTickets),
      deliveredStoryPoints: numberOrNull(member.completedStoryPoints),
      commits: numberOrNull(member.authoredCommits),
      mergeCommits: numberOrNull(member.mergeCommits),
      pullRequests: numberOrNull(member.pullRequests),
      mergedPullRequests: numberOrNull(member.mergedPullRequests),
      reviews: numberOrNull(member.reviews),
      approvals: numberOrNull(member.approvals),
      testsExecuted: numberOrNull(member.testsExecuted),
      testsSuccessRate: numberOrNull(member.testsSuccessRate),
      status: member.attention?.label || null,
    }))),
    github: Object.freeze(collectiveGithub ? {
      commits: collectiveGithub.authoredCommits,
      mergeCommits: collectiveGithub.mergeCommits,
      pullRequests: collectiveGithub.pullRequests,
      mergedPullRequests: collectiveGithub.mergedPullRequests,
      reviews: collectiveGithub.reviews,
      approvals: collectiveGithub.approvals,
    } : {
      commits: sumAvailable(members, 'authoredCommits'),
      mergeCommits: sumAvailable(members, 'mergeCommits'),
      pullRequests: sumAvailable(members, 'pullRequests'),
      mergedPullRequests: sumAvailable(members, 'mergedPullRequests'),
      reviews: sumAvailable(members, 'reviews'),
      approvals: sumAvailable(members, 'approvals'),
    }),
    alerts: Object.freeze(reportAlerts),
    recommendations: Object.freeze([...new Set(reportAlerts
      .map((alert) => alert.recommendation)
      .filter(Boolean))]),
  });
}

async function requestSprintReportExport(model) {
  return exportSprintReport(model);
}

export { buildSprintReportModel, requestSprintReportExport };
