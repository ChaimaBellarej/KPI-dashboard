import { buildTeamMembers, buildScopedGithubSummary } from './teamMetrics';
import { getAnalysisContextItems } from './analysisMetrics';

function nullable(value) {
  return value === undefined || value === '' ? null : value;
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function sumAvailable(items, key, requireComplete = false) {
  const allValues = items.map((item) => finiteOrNull(item?.[key]));
  if (requireComplete && allValues.some((value) => value === null)) return null;
  const values = allValues.filter((value) => value !== null);
  return values.length ? values.reduce((total, value) => total + value, 0) : null;
}

function normalizeLevel(tone) {
  if (tone === 'critical' || tone === 'danger') return 'high';
  if (tone === 'warning') return 'medium';
  return 'low';
}

function bugWeight(bug) {
  const severity = String(bug.severity || bug.priority || '').toLowerCase();
  if (severity.includes('critical') || severity.includes('critique') || severity.includes('highest')) return 3;
  if (severity.includes('major') || severity.includes('high') || severity.includes('élev')) return 2;
  return 1;
}

function buildSprintAiContext(data, context, analysis) {
  const sprint = analysis?.metrics?.selectedSprints?.length === 1
    ? analysis.metrics.selectedSprints[0]
    : null;
  if (!data || !analysis || !sprint) {
    const error = new Error('Sélectionnez un seul sprint pour générer une analyse IA.');
    error.code = 'AI_SINGLE_SPRINT_REQUIRED';
    throw error;
  }

  const kpis = analysis.metrics.kpis;
  const { tickets, bugs } = getAnalysisContextItems(data, analysis.metrics, context);
  const blockedTickets = tickets.filter((ticket) => ticket.status === 'Blocked').slice(0, 10);
  const importantBugs = [...bugs].sort((left, right) => bugWeight(right) - bugWeight(left)).slice(0, 10);
  const members = buildTeamMembers(data, context);

  return Object.freeze({
    context: Object.freeze({
      projectKey: nullable(data.project?.key),
      projectName: nullable(data.project?.name),
      epicKey: nullable(analysis.metrics.selectedEpic?.key),
      epicName: nullable(analysis.metrics.selectedEpic?.name || analysis.metrics.selectedEpic?.summary),
      sprintId: nullable(sprint.id),
      sprintName: nullable(sprint.name),
      sprintState: nullable(sprint.state || sprint.status),
      startDate: nullable(sprint.startDate),
      endDate: nullable(sprint.endDate),
      daysRemaining: analysis.metrics.isCurrentSprint ? finiteOrNull(analysis.metrics.daysRemaining) : null,
      scope: context.scope,
    }),
    kpis: Object.freeze({
      velocity: finiteOrNull(kpis.velocity),
      completionRate: finiteOrNull(kpis.completionRate),
      plannedStoryPoints: finiteOrNull(kpis.plannedStoryPoints),
      deliveredStoryPoints: finiteOrNull(kpis.deliveredStoryPoints),
      remainingStoryPoints: finiteOrNull(kpis.remainingStoryPoints),
      totalTickets: finiteOrNull(kpis.totalTickets),
      ticketsDone: finiteOrNull(kpis.ticketsDone),
      ticketsBlocked: finiteOrNull(kpis.ticketsBlocked),
      blockageRate: finiteOrNull(analysis.values.blockage),
      openBugs: finiteOrNull(kpis.openBugs),
      criticalBugs: finiteOrNull(kpis.criticalBugs),
      qualityRate: finiteOrNull(analysis.values.quality),
      reliabilityRate: finiteOrNull(analysis.values.reliability),
      riskScore: finiteOrNull(analysis.forecast?.riskScore),
      riskLevel: nullable(analysis.forecast?.value),
    }),
    trends: Object.freeze(analysis.variations.map((item) => Object.freeze({
      key: item.key,
      current: finiteOrNull(item.value),
      delta: item.variation?.available ? finiteOrNull(item.variation.delta) : null,
      trend: item.variation?.available ? nullable(item.variation.trend) : null,
      available: item.variation?.available ? 'yes' : 'no',
    }))),
    platforms: Object.freeze(analysis.platforms.map((platform) => Object.freeze({
      name: platform.label,
      completionRate: finiteOrNull(platform.completion),
      reliabilityRate: finiteOrNull(platform.reliability),
      qualityRate: finiteOrNull(platform.quality),
      blockageRate: finiteOrNull(platform.blockage),
      deliveredStoryPoints: finiteOrNull(platform.delivered),
      remainingStoryPoints: finiteOrNull(platform.remaining),
      openBugs: finiteOrNull(platform.openBugs),
      ticketsBlocked: finiteOrNull(platform.blockedTickets),
      status: nullable(platform.status?.label),
    }))),
    blockedTickets: Object.freeze(blockedTickets.map((ticket) => Object.freeze({
      key: nullable(ticket.key || ticket.id),
      title: nullable(ticket.summary || ticket.title),
      status: nullable(ticket.status),
      priority: nullable(ticket.priority),
      storyPoints: finiteOrNull(ticket.storyPoints ?? ticket.points),
      scope: nullable(ticket.scope || ticket.platform),
    }))),
    importantBugs: Object.freeze(importantBugs.map((bug) => Object.freeze({
      key: nullable(bug.key || bug.id),
      title: nullable(bug.summary || bug.title),
      status: nullable(bug.jiraStatus || bug.status),
      severity: nullable(bug.severity),
      priority: nullable(bug.priority),
      ageDays: finiteOrNull(bug.ageDays),
      linkedTicket: nullable(bug.linkedTicket),
    }))),
    activeAlerts: Object.freeze(analysis.recommendations.slice(0, 10).map((alert) => Object.freeze({
      id: nullable(alert.id),
      title: nullable(alert.title),
      level: normalizeLevel(alert.tone),
      cause: /^(blocked|quality)-/.test(String(alert.id || '')) ? null : nullable(alert.cause),
      impact: nullable(alert.impact),
      recommendation: nullable(alert.action),
      reference: nullable(alert.reference),
    }))),
    teamSummary: Object.freeze({
      memberCount: members.length,
      assignedTickets: sumAvailable(members, 'jiraAssignedTickets'),
      completedTickets: sumAvailable(members, 'jiraCompletedTickets'),
      completedStoryPoints: sumAvailable(members, 'completedStoryPoints', data.source === 'jira'),
      authoredCommits: sumAvailable(members, 'authoredCommits'),
      mergeCommits: sumAvailable(members, 'mergeCommits'),
      pullRequests: sumAvailable(members, 'pullRequests'),
      mergedPullRequests: sumAvailable(members, 'mergedPullRequests'),
      reviews: sumAvailable(members, 'reviews'),
      approvals: sumAvailable(members, 'approvals'),
      ...(data.source === 'jira' ? buildScopedGithubSummary(data, context) : {}),
    }),
  });
}

export { buildSprintAiContext };
