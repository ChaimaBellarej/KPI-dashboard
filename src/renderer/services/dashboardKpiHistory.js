import '../../shared/kpiHistoryCalculator.js';

const cardMetrics = Object.freeze({
  velocity: 'velocity',
  completion: 'completionRate',
  reliability: 'reliabilityRate',
  blockage: 'blockageRate',
  quality: 'qualityRate',
});

function getServices() {
  const performance = globalThis.PerformanceKpiService;
  const history = globalThis.KpiHistoryCalculator;
  if (!performance?.calculateDeliveryForecast || !history?.createHistory) {
    throw new Error('Les services d’historique KPI sont indisponibles.');
  }
  return { performance, history };
}

function createHistoryRequest(data, context) {
  return Object.freeze({
    projectKey: data.project?.key || data.project?.id || null,
    epicKey: context.epicId || null,
    sprintIds: Object.freeze(context.sprintIds.map(String)),
    scope: context.scope === 'All' ? 'Global' : context.scope,
  });
}

function createHistoryContextKey(request) {
  return [request.projectKey || '', request.epicKey || '', request.sprintIds.join(','), request.scope].join('|');
}

function enrichKpis(metric, performance) {
  return Object.freeze({
    ...metric,
    blockageRate: performance.calculateBlockage(metric.ticketsBlocked, metric.totalTickets),
    qualityRate: performance.calculateQuality(metric.openBugs, metric.totalTickets),
    reliabilityRate: performance.calculateDeliveryReliability(metric),
  });
}

function unavailableVariation() {
  return Object.freeze({ available: false, delta: null, trend: 'unavailable', tone: 'neutral', label: 'Pas de comparaison disponible' });
}

function createVariation(delta, trend, comparisonLabel) {
  if (delta === null || delta === undefined || trend === 'unavailable') return unavailableVariation();
  const value = Number(delta);
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Math.abs(value));
  const signedValue = value > 0 ? `+${formatted}` : value < 0 ? `−${formatted}` : '0';
  const tone = trend === 'improved' ? 'positive' : trend === 'declined' ? 'negative' : 'neutral';
  return Object.freeze({
    available: true,
    delta: value,
    trend,
    tone,
    label: value === 0 ? `Stable ${comparisonLabel}` : `${signedValue} pts ${comparisonLabel}`,
  });
}

function riskVariation(metrics, previousKpis, performance, comparisonLabel) {
  if (!previousKpis) return unavailableVariation();
  const requiredMetrics = ['completionRate', 'ticketsBlocked', 'totalTickets', 'criticalBugs', 'remainingStoryPoints'];
  if (requiredMetrics.some((metric) => previousKpis[metric] === null || previousKpis[metric] === undefined)) {
    return unavailableVariation();
  }
  const current = performance.calculateDeliveryForecast(metrics.kpis, {
    isActive: metrics.isCurrentSprint,
    daysRemaining: metrics.daysRemaining,
  });
  const previous = performance.calculateDeliveryForecast(previousKpis, { isActive: false });
  if (!current.available || !previous.available) return unavailableVariation();
  const delta = current.riskScore - previous.riskScore;
  const trend = delta === 0 ? 'stable' : delta < 0 ? 'improved' : 'declined';
  return createVariation(delta, trend, comparisonLabel);
}

function mapHistoryToVariations(historyResult, metrics, comparisonLabel) {
  const { performance } = getServices();
  const variations = Object.fromEntries(Object.entries(cardMetrics).map(([cardId, metric]) => [
    cardId,
    createVariation(historyResult?.deltas?.[metric], historyResult?.trends?.[metric], comparisonLabel),
  ]));
  variations.risk = riskVariation(metrics, historyResult?.previous?.kpis, performance, comparisonLabel);
  return Object.freeze(variations);
}

function createMockHistory(metrics) {
  const { performance, history } = getServices();
  const current = Object.freeze({ kpis: enrichKpis(metrics.kpis, performance) });
  const previous = Object.freeze({ kpis: enrichKpis(metrics.previousKpis, performance) });
  return history.createHistory(current, previous);
}

function buildDashboardKpiVariations(data, context, metrics, historyState) {
  if (!data || !metrics) return Object.freeze({});
  if (data.source !== 'jira') {
    return mapHistoryToVariations(createMockHistory(metrics), metrics, 'vs période précédente');
  }

  const expectedKey = createHistoryContextKey(createHistoryRequest(data, context));
  if (historyState?.contextKey !== expectedKey || !historyState?.history?.previous) {
    const unavailable = Object.fromEntries([...Object.keys(cardMetrics), 'risk'].map((id) => [id, unavailableVariation()]));
    return Object.freeze(unavailable);
  }
  const variations = mapHistoryToVariations(historyState.history, metrics, 'vs snapshot précédent');
  const current = {
    ...enrichKpis(metrics.kpis, getServices().performance),
    blockageRate: getServices().performance.calculateBlockage(metrics.kpis.ticketsBlocked, metrics.kpis.totalTickets, { requireTickets: true }),
    qualityRate: getServices().performance.calculateQuality(metrics.kpis.openBugs, metrics.kpis.totalTickets, { requireTickets: true }),
  };
  return Object.freeze({
    ...Object.fromEntries(Object.entries(cardMetrics).map(([card, metric]) => {
      const value = current[metric];
      const captured = historyState.history.current?.kpis?.[metric];
      // A stored delta describes two snapshots, not newer or incomplete loaded data.
      const compatible = value !== null && value !== undefined && Number.isFinite(Number(value))
        && captured !== null && captured !== undefined && Number(value) === Number(captured);
      return [card, compatible ? variations[card] : unavailableVariation()];
    })),
    // Historical snapshots do not store the deadline inputs needed to compare this score.
    risk: unavailableVariation(),
  });
}

export { buildDashboardKpiVariations, createHistoryContextKey, createHistoryRequest };
