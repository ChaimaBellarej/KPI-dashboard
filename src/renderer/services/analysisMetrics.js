import { buildDashboardAlerts } from './dashboardAlerts';
import { buildDashboardKpiVariations, createHistoryContextKey, createHistoryRequest } from './dashboardKpiHistory';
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

// Live axes describe a technical grouping, never business impact or a Jira urgency field.
function liveMatrixItem(item, tickets) {
  const priority = item.data.priority;
  const priorityLevel = ['Critique', 'Élevé', 'Critical', 'Highest', 'High'].includes(priority)
    ? 'high'
    : ['Modéré', 'Major', 'Medium'].includes(priority)
      ? 'medium'
      : ['Low', 'Lowest'].includes(priority) ? 'low' : null;
  // A Live bug is itself a Jira issue. Match its identifier, not a fabricated ticket relation.
  const ticket = item.kind === 'ticket' ? item.data : tickets.find((value) => String(value.id) === String(item.data.id));
  const blocked = ticket?.status === 'Blocked';
  const followUpLevel = blocked ? 'high' : null;
  const criteria = [
    priorityLevel
      ? `Priorité Jira « ${priority} » regroupée par la règle interne ; ce n’est pas un impact métier.`
      : priority ? `Priorité Jira « ${priority} » non reconnue par les règles de regroupement.` : 'Priorité Jira indisponible.',
    blocked
      ? `Statut Jira « ${ticket.rawStatus || ticket.status} » normalisé en Blocked : signal de suivi fort selon la règle interne.`
      : 'Signal de suivi indisponible : aucun critère suffisant parmi les données chargées. L’absence de blocage ne prouve pas une faible urgence.',
    'L’âge seul et la date de fin du sprint ne déterminent pas ce signal. Aucun SLA ni urgence Jira n’est fourni par le contrat actuel.',
  ];
  return Object.freeze({
    ...item,
    id: item.data.id,
    title: item.data.title || item.data.summary || 'Élément sans titre',
    mode: 'live-prioritization',
    priorityLevel,
    followUpLevel,
    classified: priorityLevel !== null && followUpLevel !== null,
    jiraStatus: ticket?.rawStatus || item.data.rawStatus || null,
    criteria: Object.freeze(criteria),
  });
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
  if (data.source === 'jira') {
    const bugIds = new Set(bugs.map((bug) => String(bug.id)));
    const liveItems = [
      ...bugs.map((bug) => ({ kind: 'bug', data: bug })),
      ...tickets.filter((ticket) => ticket.status === 'Blocked' && !bugIds.has(String(ticket.id)))
        .map((ticket) => ({ kind: 'ticket', data: ticket })),
    ].map((item) => liveMatrixItem(item, tickets));
    return Object.freeze({
      available: true,
      mode: 'live-prioritization',
      items: Object.freeze(liveItems.filter((item) => item.classified)),
      unclassifiedItems: Object.freeze(liveItems.filter((item) => !item.classified)),
    });
  }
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

function finiteMetric(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : null;
}

function toDetailItem(kind, source) {
  if (!source) return null;
  if (kind === 'bug') {
    return Object.freeze({
      kind: 'Bug',
      id: source.id || '—',
      title: source.title || source.summary || 'Titre indisponible',
      description: source.description || null,
      tone: source.severity === 'Critical' ? 'critical' : source.source === 'jira' && !source.severity ? 'info' : 'warning',
      meta: Object.freeze(source.source === 'jira' ? compact([
        source.platform,
        source.jiraStatus,
        `Priorité Jira : ${source.priority || 'Indisponible'}`,
        `Sévérité : ${source.severity || 'Indisponible'}`,
        `Impact métier : ${source.impact || 'Indisponible'}`,
        `Environnement : ${source.environment || 'Indisponible'}`,
        `SLA : ${source.targetDays ?? 'Indisponible'}`,
        `Ticket lié : ${source.linkedTicket || 'Indisponible'}`,
      ]) : compact([source.platform, source.severity, source.status])),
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
      finiteMetric(source.points ?? source.storyPoints) !== null
        ? `${finiteMetric(source.points ?? source.storyPoints)} points`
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
  if (data.source === 'jira') {
    return Object.freeze({
      type: 'matrix',
      mode: 'live-prioritization',
      eyebrow: 'Priorisation des éléments à surveiller',
      title: item.title,
      priority: item.data.priority || null,
      priorityLevel: item.priorityLevel,
      followUpLevel: item.followUpLevel,
      jiraStatus: item.jiraStatus,
      criteria: item.criteria,
      items: uniqueDetailItems([sourceItem, toDetailItem('ticket', linkedTicket)]),
    });
  }
  return Object.freeze({
    type: 'matrix',
    eyebrow: 'Matrice Impact × Urgence',
    title: item.title,
    impact: item.impact,
    urgency: item.urgency,
    items: uniqueDetailItems([sourceItem, toDetailItem('ticket', linkedTicket)]),
  });
}

function platformView(metric, label, service, source) {
  const blockage = service.calculateBlockage(metric.ticketsBlocked, metric.totalTickets, { requireTickets: source === 'jira' });
  const reliability = service.calculateDeliveryReliability(metric);
  const quality = service.calculateQuality(metric.openBugs, metric.totalTickets, { requireTickets: source === 'jira' });
  return Object.freeze({
    label,
    completion: metric.completionRate,
    reliability,
    quality,
    qualityLabel: source === 'jira' ? 'Qualité (bugs ouverts)' : 'Qualité',
    blockage,
    delivered: metric.deliveredStoryPoints,
    remaining: metric.remainingStoryPoints,
    openBugs: metric.openBugs,
    blockedTickets: metric.ticketsBlocked,
    status: Object.freeze(service.classifyHealthScore(reliability)),
  });
}

function historyLabel(data, metrics, historyState, context) {
  if (data.source === 'jira') {
    const expectedKey = createHistoryContextKey(createHistoryRequest(data, context));
    if (historyState?.contextKey !== expectedKey) return 'Aucune mesure antérieure compatible';
    const value = historyState?.history?.previous?.capturedAtUtc;
    if (!value || !Number.isFinite(new Date(value).getTime())) return 'Aucune mesure antérieure compatible';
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
    quality: service.calculateQuality(metrics.kpis.openBugs, metrics.kpis.totalTickets, { requireTickets: data.source === 'jira' }),
    blockage: service.calculateBlockage(metrics.kpis.ticketsBlocked, metrics.kpis.totalTickets, { requireTickets: data.source === 'jira' }),
  };
  return Object.freeze(Object.entries(values).map(([key, value]) => Object.freeze({
    key,
    label: key === 'quality' && data.source === 'jira' ? 'Qualité (bugs ouverts)' : undefined,
    value,
    variation: key === 'quality' && value === null ? null : variations[key],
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
    platformView(metrics.platformKpis.Web, 'Web', service, data.source),
    platformView(metrics.platformKpis.Mobile, 'Mobile', service, data.source),
  ].filter((platform) => context.scope === 'All' || platform.label === context.scope));

  return Object.freeze({
    metrics,
    forecast,
    health,
    factors: Object.freeze(forecast.factors.map((factor) => Object.freeze({ ...factor }))),
    variations: buildVariations(data, context, metrics, historyState, service),
    comparisonLabel: historyLabel(data, metrics, historyState, context),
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
      quality: service.calculateQuality(metrics.kpis.openBugs, metrics.kpis.totalTickets, { requireTickets: data.source === 'jira' }),
      blockage: service.calculateBlockage(metrics.kpis.ticketsBlocked, metrics.kpis.totalTickets, { requireTickets: data.source === 'jira' }),
    }),
  });
}

export {
  buildAnalysisAlertDetail,
  buildAnalysisMetrics,
  buildMatrixItemDetail,
  getContextItems as getAnalysisContextItems,
};
