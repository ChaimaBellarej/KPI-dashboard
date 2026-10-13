import { buildDashboardAlerts } from './dashboardAlerts';
import { buildDashboardKpiVariations } from './dashboardKpiHistory';
import { calculateDashboardMetrics } from './dashboardMetrics';

function getPerformanceService() {
  const service = globalThis.PerformanceKpiService;
  if (!service?.calculateDeliveryForecast || !service?.calculateDeliveryReliability) {
    throw new Error('Le service KPI partagé est indisponible.');
  }
  return service;
}

function sameContext(item, data, metrics, context) {
  if (context.scope !== 'All' && item.platform !== context.scope) return false;
  const itemEpic = item.epicId || item.epicKey || null;
  const epicValues = [metrics.selectedEpic?.id, metrics.selectedEpic?.key].filter(Boolean).map(String);
  if (itemEpic && !epicValues.includes(String(itemEpic))) return false;
  if (!itemEpic && data.source === 'jira') return false;

  const selectedIds = new Set(metrics.selectedSprints.map((sprint) => String(sprint.id)));
  const linkedIds = Array.isArray(item.sprintIds)
    ? item.sprintIds.map(String)
    : item.sprintId ? [String(item.sprintId)] : [];
  if (linkedIds.length) return linkedIds.some((id) => selectedIds.has(id));
  return data.source !== 'jira'
    && metrics.selectedSprints.length === 1
    && String(metrics.selectedSprints[0]?.id) === String(data.currentSprint?.id);
}

function getMatrixLevel(item, dimension) {
  const source = item.data;
  if (dimension === 'impact') {
    const value = item.kind === 'bug'
      ? source.impact || source.severity || source.priority
      : source.priority;
    if (['Critique', 'Élevé', 'Critical', 'Highest', 'High'].includes(value)) return 'high';
    if (['Modéré', 'Major', 'Medium'].includes(value)) return 'medium';
    return 'low';
  }
  if (item.kind === 'ticket') return source.status === 'Blocked' ? 'high' : source.priority === 'High' ? 'medium' : 'low';
  if (source.severity === 'Critical') return 'high';
  if (Number.isFinite(Number(source.ageDays)) && Number.isFinite(Number(source.targetDays))
    && Number(source.ageDays) >= Number(source.targetDays)) return 'high';
  if (source.severity === 'Major') return 'medium';
  if (Number.isFinite(Number(source.ageDays)) && Number.isFinite(Number(source.targetDays))
    && Number(source.ageDays) >= Math.ceil(Number(source.targetDays) * 0.6)) return 'medium';
  return 'low';
}

function buildMatrix(data, metrics, context) {
  const tickets = (data.tickets || []).filter((ticket) => sameContext(ticket, data, metrics, context));
  const ticketIds = new Set(tickets.map((ticket) => String(ticket.id)));
  const detailedContextAvailable = data.source === 'jira'
    || (metrics.selectedSprints.length === 1
      && String(metrics.selectedSprints[0]?.id) === String(data.currentSprint?.id));
  if (!detailedContextAvailable) return Object.freeze({ available: false, items: Object.freeze([]) });

  const bugs = (data.bugs || []).filter((bug) => {
    if (bug.status === 'Closed') return false;
    if (sameContext(bug, data, metrics, context)) return true;
    return bug.linkedTicket && ticketIds.has(String(bug.linkedTicket))
      && (context.scope === 'All' || bug.platform === context.scope);
  });
  const items = [
    ...bugs.map((bug) => ({ kind: 'bug', data: bug })),
    ...tickets.filter((ticket) => ticket.status === 'Blocked').map((ticket) => ({ kind: 'ticket', data: ticket })),
  ].map((item) => Object.freeze({
    ...item,
    id: item.data.id,
    title: item.data.title || item.data.summary || 'Élément sans titre',
    impact: getMatrixLevel(item, 'impact'),
    urgency: getMatrixLevel(item, 'urgency'),
  }));
  return Object.freeze({ available: true, items: Object.freeze(items) });
}

function compact(values) {
  return values.filter((value) => value !== null && value !== undefined && value !== '');
}

function toDetailItem(kind, source) {
  if (!source) return null;
  if (kind === 'bug') {
    return Object.freeze({
      kind: 'Bug',
      id: source.id || '—',
      title: source.title || source.summary || 'Titre indisponible',
      description: source.description || null,
      tone: source.severity === 'Critical' ? 'critical' : 'warning',
      meta: Object.freeze(compact([source.platform, source.severity, source.status])),
      linkedTicket: source.linkedTicket || null,
      recommendation: source.recommendation || null,
    });
  }
  if (kind === 'pullRequest') {
    return Object.freeze({
      kind: 'Pull request',
      id: source.id === null || source.id === undefined ? '—' : `#${source.id}`,
      title: source.title || 'Titre indisponible',
      description: source.description || null,
      tone: source.checks === 'Failed' ? 'critical' : 'warning',
      meta: Object.freeze(compact([source.repository, source.author, source.status, source.checks])),
      linkedTicket: source.jiraKey || null,
      recommendation: null,
    });
  }
  return Object.freeze({
    kind: 'Ticket',
    id: source.id || source.key || '—',
    title: source.title || source.summary || 'Titre indisponible',
    description: source.description || null,
    tone: source.status === 'Blocked' ? 'critical' : 'info',
    meta: Object.freeze(compact([
      source.platform,
      source.status,
      Number.isFinite(Number(source.points ?? source.storyPoints))
        ? `${Number(source.points ?? source.storyPoints)} points`
        : null,
      source.assignee,
    ])),
    linkedTicket: null,
    recommendation: null,
  });
}

function uniqueDetailItems(items) {
  const seen = new Set();
  return Object.freeze(items.filter(Boolean).filter((item) => {
    const key = `${item.kind}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }));
}

function getContextItems(data, metrics, context) {
  const tickets = (data.tickets || []).filter((ticket) => sameContext(ticket, data, metrics, context));
  const ticketIds = new Set(tickets.map((ticket) => String(ticket.id)));
  const bugs = (data.bugs || []).filter((bug) => (
    bug.status !== 'Closed'
    && (sameContext(bug, data, metrics, context)
      || (bug.linkedTicket && ticketIds.has(String(bug.linkedTicket))))
  ));
  return { tickets, bugs };
}

function buildAnalysisAlertDetail(alert, data, metrics, context) {
  const { tickets, bugs } = getContextItems(data, metrics, context);
  const alertId = String(alert?.id || '');
  let items = [];

  if (alertId.startsWith('blocked-')) {
    items = tickets.filter((ticket) => ticket.status === 'Blocked').map((ticket) => toDetailItem('ticket', ticket));
  } else if (alertId.startsWith('quality-')) {
    const linkedTicketIds = new Set(bugs.map((bug) => String(bug.linkedTicket || '')).filter(Boolean));
    items = [
      ...bugs.map((bug) => toDetailItem('bug', bug)),
      ...tickets.filter((ticket) => linkedTicketIds.has(String(ticket.id))).map((ticket) => toDetailItem('ticket', ticket)),
    ];
  } else if (alertId.startsWith('review-')) {
    const pullRequestId = alertId.slice('review-'.length);
    const pullRequest = (data.pullRequests || []).find((item) => String(item.id) === pullRequestId);
    items = [toDetailItem('pullRequest', pullRequest)];
  } else if (alertId === 'risk') {
    items = [
      ...tickets.filter((ticket) => ticket.status === 'Blocked').map((ticket) => toDetailItem('ticket', ticket)),
      ...bugs.filter((bug) => bug.severity === 'Critical').map((bug) => toDetailItem('bug', bug)),
    ];
  } else if (alertId === 'completion' || alertId === 'reliability') {
    items = tickets.filter((ticket) => ticket.status !== 'Done').map((ticket) => toDetailItem('ticket', ticket));
  }

  return Object.freeze({
    type: 'alert',
    eyebrow: 'Éléments concernés',
    title: alert?.title || 'Alerte analysée',
    alert,
    items: uniqueDetailItems(items),
  });
}

function buildMatrixItemDetail(item, data) {
  const sourceItem = toDetailItem(item.kind, item.data);
  const linkedTicket = item.kind === 'bug' && item.data?.linkedTicket
    ? (data.tickets || []).find((ticket) => String(ticket.id) === String(item.data.linkedTicket))
    : null;
  return Object.freeze({
    type: 'matrix',
    eyebrow: 'Matrice Impact × Urgence',
    title: item.title,
    impact: item.impact,
    urgency: item.urgency,
    items: uniqueDetailItems([sourceItem, toDetailItem('ticket', linkedTicket)]),
  });
}

function platformView(metric, label, service) {
  const blockage = service.calculateBlockage(metric.ticketsBlocked, metric.totalTickets);
  const reliability = service.calculateDeliveryReliability(metric);
  const quality = service.calculateQuality(metric.openBugs, metric.totalTickets);
  return Object.freeze({
    label,
    completion: metric.completionRate,
    reliability,
    quality,
    blockage,
    delivered: metric.deliveredStoryPoints,
    remaining: metric.remainingStoryPoints,
    openBugs: metric.openBugs,
    blockedTickets: metric.ticketsBlocked,
    status: Object.freeze(service.classifyHealthScore(reliability)),
  });
}

function historyLabel(data, metrics, historyState) {
  if (data.source === 'jira') {
    const value = historyState?.history?.previous?.capturedAtUtc;
    if (!value) return 'Aucune mesure antérieure compatible';
    return `Snapshot du ${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))}`;
  }
  if (!metrics.previousSprints.length) return 'Aucun sprint antérieur';
  return metrics.previousSprints.map((sprint) => sprint.name || sprint.id).join(' · ');
}

function buildVariations(data, context, metrics, historyState, service) {
  if (data.source !== 'jira' && !metrics.previousSprints.length) {
    return Object.freeze(['completion', 'reliability', 'quality', 'blockage'].map((key) => Object.freeze({
      key,
      value: key === 'completion'
        ? metrics.kpis.completionRate
        : key === 'reliability'
          ? service.calculateDeliveryReliability(metrics.kpis)
          : key === 'quality'
            ? service.calculateQuality(metrics.kpis.openBugs, metrics.kpis.totalTickets)
            : service.calculateBlockage(metrics.kpis.ticketsBlocked, metrics.kpis.totalTickets),
      variation: Object.freeze({ available: false, delta: null, trend: 'unavailable', tone: 'neutral', label: 'Pas de comparaison disponible' }),
    })));
  }
  const variations = buildDashboardKpiVariations(data, context, metrics, historyState);
  const values = {
    completion: metrics.kpis.completionRate,
    reliability: service.calculateDeliveryReliability(metrics.kpis),
    quality: service.calculateQuality(metrics.kpis.openBugs, metrics.kpis.totalTickets),
    blockage: service.calculateBlockage(metrics.kpis.ticketsBlocked, metrics.kpis.totalTickets),
  };
  return Object.freeze(Object.entries(values).map(([key, value]) => Object.freeze({
    key,
    value,
    variation: variations[key],
  })));
}

function buildAnalysisMetrics(data, context, historyState, dashboardMetrics = null) {
  const service = getPerformanceService();
  const metrics = dashboardMetrics || calculateDashboardMetrics(data, context);
  const forecast = service.calculateDeliveryForecast(metrics.kpis, {
    isActive: metrics.isCurrentSprint,
    daysRemaining: metrics.daysRemaining,
  });
  const health = service.calculateHealth(metrics.kpis);
  const alerts = buildDashboardAlerts(data, metrics, context);
  const platforms = Object.freeze([
    platformView(metrics.platformKpis.Web, 'Web', service),
    platformView(metrics.platformKpis.Mobile, 'Mobile', service),
  ].filter((platform) => context.scope === 'All' || platform.label === context.scope));

  return Object.freeze({
    metrics,
    forecast,
    health,
    factors: Object.freeze(forecast.factors.map((factor) => Object.freeze({ ...factor }))),
    variations: buildVariations(data, context, metrics, historyState, service),
    comparisonLabel: historyLabel(data, metrics, historyState),
    platforms,
    matrix: buildMatrix(data, metrics, context),
    recommendations: alerts,
    signalCount: forecast.factors.filter((factor) => factor.score > 0).length,
    values: Object.freeze({
      blockedTickets: metrics.kpis.ticketsBlocked,
      criticalBugs: metrics.kpis.criticalBugs,
      remainingStoryPoints: metrics.kpis.remainingStoryPoints,
      completion: metrics.kpis.completionRate,
      reliability: service.calculateDeliveryReliability(metrics.kpis),
      quality: service.calculateQuality(metrics.kpis.openBugs, metrics.kpis.totalTickets),
      blockage: service.calculateBlockage(metrics.kpis.ticketsBlocked, metrics.kpis.totalTickets),
    }),
  });
}

export {
  buildAnalysisAlertDetail,
  buildAnalysisMetrics,
  buildMatrixItemDetail,
  getContextItems as getAnalysisContextItems,
};
