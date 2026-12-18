import { calculateDashboardMetrics } from './dashboardMetrics';
import { buildDashboardAlerts } from './dashboardAlerts';
import { getDeadlinePresentation } from './deadlinePresentation';

function getPerformanceService() {
  const service = globalThis.PerformanceKpiService;
  if (!service?.calculateBlockage || !service?.classifyCompletion) {
    throw new Error('Le service KPI partagé est indisponible.');
  }
  return service;
}

function uniqueBy(items, keyOf) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function matchesContext(item, data, metrics, context) {
  if (context.scope !== 'All' && item.platform !== context.scope) return false;
  const epicValues = [metrics.selectedEpic?.id, metrics.selectedEpic?.key].filter(Boolean).map(String);
  const itemEpic = item.epicId || item.epicKey || item.epic || null;
  if (itemEpic && !epicValues.includes(String(itemEpic))) return false;
  if (!itemEpic && data.source === 'jira') return false;

  const selectedSprints = new Set(metrics.selectedSprints.map((sprint) => String(sprint.id)));
  const linkedSprints = Array.isArray(item.sprintIds)
    ? item.sprintIds.map(String)
    : item.sprintId !== null && item.sprintId !== undefined
      ? [String(item.sprintId)]
      : [];
  return linkedSprints.length ? linkedSprints.some((id) => selectedSprints.has(id)) : data.source !== 'jira';
}

function alert(value) {
  return Object.freeze(value);
}

function toneFromStatus(status) {
  return status?.tone === 'danger' ? 'critical' : 'warning';
}

function buildAlertCenter(data, context) {
  if (!data?.epics?.length || !data?.sprints?.length || !context?.sprintIds?.length) {
    return Object.freeze({ alerts: Object.freeze([]), context: null });
  }

  const metrics = calculateDashboardMetrics(data, context);
  const service = getPerformanceService();
  const thresholds = service.getThresholds();
  const { kpis } = metrics;
  const dashboardAlerts = buildDashboardAlerts(data, metrics, context, { limit: null });
  const tickets = (data.tickets || []).filter((ticket) => matchesContext(ticket, data, metrics, context));
  const ticketIds = new Set(tickets.map((ticket) => String(ticket.key || ticket.id)));
  const bugs = uniqueBy((data.bugs || []).filter((bug) => (
    matchesContext(bug, data, metrics, context)
    || (bug.linkedTicket && ticketIds.has(String(bug.linkedTicket)))
  )), (bug) => String(bug.key || bug.id));
  const sprintLabel = metrics.selectedSprints.map((sprint) => sprint.name || sprint.id).join(' · ');
  const scopeLabel = context.scope === 'All' ? 'Global' : context.scope;
  const commonMeta = [scopeLabel, sprintLabel].filter(Boolean).join(' · ');
  const alerts = [];

  bugs.filter((bug) => bug.status !== 'Closed' && bug.severity === 'Critical').forEach((bug) => {
    const key = bug.key || bug.id || 'Bug';
    alerts.push(alert({
      id: `critical-bug-${key}`,
      kind: 'criticalBug',
      reference: key,
      priority: 100,
      tone: 'critical',
      toneLabel: 'Critique',
      iconName: 'bug',
      title: `Bug critique : ${key}`,
      description: bug.title || bug.summary || 'Intitulé indisponible',
      meta: [bug.assignee && `Responsable : ${bug.assignee}`, commonMeta].filter(Boolean).join(' · '),
      page: 'analysis',
    }));
  });

  tickets.filter((ticket) => ticket.status === 'Blocked').forEach((ticket) => {
    const key = ticket.key || ticket.id || 'Ticket';
    alerts.push(alert({
      id: `blocked-ticket-${key}`,
      kind: 'blockedTicket',
      reference: key,
      priority: 90,
      tone: ['Critical', 'Highest'].includes(ticket.priority) ? 'critical' : 'warning',
      toneLabel: ['Critical', 'Highest'].includes(ticket.priority) ? 'Critique' : 'À surveiller',
      iconName: 'blocked',
      title: `${key} est bloqué`,
      description: ticket.title || ticket.summary || 'Intitulé indisponible',
      meta: [ticket.assignee && `Responsable : ${ticket.assignee}`, commonMeta].filter(Boolean).join(' · '),
      page: 'analysis',
    }));
  });

  const hasKpiData = kpis.totalTickets > 0;
  const blockageRate = hasKpiData ? service.calculateBlockage(kpis.ticketsBlocked, kpis.totalTickets) : null;
  const qualityRate = hasKpiData ? service.calculateQuality(kpis.openBugs, kpis.totalTickets) : null;
  const reliabilityRate = hasKpiData ? service.calculateDeliveryReliability(kpis) : null;
  const completionStatus = kpis.plannedStoryPoints > 0 ? service.classifyCompletion(kpis.completionRate) : null;
  const blockageStatus = blockageRate === null ? null : service.classifyBlockage(blockageRate);
  const qualityStatus = qualityRate === null ? null : service.classifyQuality(qualityRate);
  const reliabilityStatus = reliabilityRate === null || kpis.plannedStoryPoints <= 0
    ? null
    : service.classifyHealthScore(reliabilityRate);
  const forecast = service.calculateDeliveryForecast(kpis, {
    isActive: metrics.isCurrentSprint && metrics.selectedSprints.length === 1,
    daysRemaining: metrics.daysRemaining,
  });
  const deadlineActive = forecast.factors.some((factor) => factor.key === 'deadline' && factor.score > 0);
  const riskAlert = dashboardAlerts.find((item) => item.id === 'risk');
  const qualityAlert = dashboardAlerts.find((item) => String(item.id).startsWith('quality-'));
  const reliabilityAlert = dashboardAlerts.find((item) => item.id === 'reliability');
  const completionAlert = dashboardAlerts.find((item) => item.id === 'completion');

  if (deadlineActive && riskAlert) {
    const deadline = getDeadlinePresentation(metrics);
    alerts.push(alert({
      id: 'deadline', kind: 'deadline', priority: 85, tone: 'warning', toneLabel: 'Échéance', iconName: 'clock',
      title: deadline?.label || 'Sprint bientôt terminé',
      description: deadline && deadline.state !== 'near'
        ? `${deadline.label} · ${kpis.remainingStoryPoints} Story Points restants`
        : `${metrics.daysRemaining} jour${metrics.daysRemaining > 1 ? 's' : ''} restant${metrics.daysRemaining > 1 ? 's' : ''} · ${kpis.remainingStoryPoints} Story Points restants`,
      meta: commonMeta, page: 'dashboard',
    }));
  }

  if (blockageStatus?.key === 'critical') {
    alerts.push(alert({
      id: 'blockage-rate', kind: 'blockage', priority: 80, tone: 'critical', toneLabel: 'Critique', iconName: 'blocked',
      title: 'Taux de blocage élevé',
      description: `${blockageRate} % · seuil critique > ${thresholds.blockage.criticalAbove} %`,
      meta: commonMeta, page: 'analysis',
    }));
  }

  if (qualityAlert && qualityStatus && qualityStatus.key !== 'stable') {
    alerts.push(alert({
      id: 'quality-rate', kind: 'quality', priority: 70, tone: toneFromStatus(qualityStatus), toneLabel: qualityStatus.label, iconName: 'quality',
      title: data.source === 'jira' ? 'Qualité — bugs ouverts à surveiller' : 'Qualité à surveiller',
      description: `${qualityRate} % · objectif ≥ ${thresholds.quality.targetAt} %${data.source === 'jira' ? ' · indice fondé sur les bugs ouverts, pas sur la qualité du code' : ''}`,
      meta: commonMeta, page: 'analysis',
    }));
  }

  if (reliabilityAlert && reliabilityStatus && reliabilityStatus.key !== 'stable') {
    alerts.push(alert({
      id: 'reliability-rate', kind: 'reliability', priority: 60, tone: toneFromStatus(reliabilityStatus), toneLabel: reliabilityStatus.label, iconName: 'target',
      title: 'Fiabilité du sprint faible',
      description: `${reliabilityRate} % · objectif ≥ ${thresholds.reliability.stableAt} %`,
      meta: commonMeta, page: 'analysis',
    }));
  }

  if (completionAlert && completionStatus && completionStatus.key !== 'healthy') {
    alerts.push(alert({
      id: 'completion-rate', kind: 'completion', priority: 50, tone: toneFromStatus(completionStatus), toneLabel: completionStatus.label, iconName: 'percentage',
      title: 'Complétion sous l’objectif',
      description: `${kpis.completionRate} % · objectif ≥ ${thresholds.completion.targetAt} %`,
      meta: commonMeta, page: 'dashboard',
    }));
  }

  return Object.freeze({
    alerts: Object.freeze(alerts.sort((first, second) => second.priority - first.priority)),
    context: Object.freeze({
      epic: metrics.selectedEpic?.name || metrics.selectedEpic?.key || null,
      sprint: sprintLabel || null,
      scope: scopeLabel,
    }),
  });
}

export { buildAlertCenter };
