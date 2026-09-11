(function createKpiHistoryCalculator(factory) {
  const service = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = service;
  if (typeof window !== 'undefined') window.KpiHistoryCalculator = service;
}(function buildKpiHistoryCalculator() {
  const METRICS = Object.freeze({
    velocity: 'higher',
    completionRate: 'higher',
    blockageRate: 'lower',
    criticalBugs: 'lower',
    qualityRate: 'higher',
    reliabilityRate: 'higher',
    authoredCommitCount: 'higher',
    pullRequestCount: 'higher',
    mergedPullRequestCount: 'higher',
    reviewCount: 'higher',
    approvalCount: 'higher',
  });

  function metricValue(snapshot, metric) {
    const value = snapshot?.kpis?.[metric];
    return value === null || value === undefined ? null : Number(value);
  }

  function createHistory(current, previous) {
    const deltas = {};
    const trends = {};

    Object.entries(METRICS).forEach(([metric, favorableDirection]) => {
      const currentValue = metricValue(current, metric);
      const previousValue = metricValue(previous, metric);
      const delta = currentValue === null || previousValue === null
        ? null
        : currentValue - previousValue;
      deltas[metric] = delta;
      trends[metric] = delta === null
        ? 'unavailable'
        : delta === 0
          ? 'stable'
          : (favorableDirection === 'higher' ? delta > 0 : delta < 0)
            ? 'improved'
            : 'declined';
    });

    return Object.freeze({
      current: current || null,
      previous: previous || null,
      deltas: Object.freeze(deltas),
      trends: Object.freeze(trends),
    });
  }

  return Object.freeze({ METRICS, createHistory });
}));
