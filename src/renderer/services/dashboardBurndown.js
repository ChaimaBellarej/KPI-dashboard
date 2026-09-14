function unavailable(reason, actual = []) {
  return Object.freeze({
    available: false,
    reason,
    trackedDays: actual.length,
    actual: Object.freeze([...actual]),
    ideal: Object.freeze([]),
    mode: 'mock',
  });
}

function aggregateMockHistory(sprints) {
  const length = Math.max(...sprints.map((sprint) => sprint.burndown?.length || 0), 0);
  return Array.from({ length }, (_, index) => sprints.reduce((total, sprint) => {
    const values = sprint.burndown || [];
    return total + Number(values[index] ?? values.at(-1) ?? 0);
  }, 0));
}

function buildMockBurndown(metrics, scope) {
  if (!metrics?.selectedSprints?.length) return unavailable('no_history');
  const sourceValues = aggregateMockHistory(metrics.selectedSprints);
  if (!sourceValues.length) return unavailable('no_history');

  const plannedAll = Number(metrics.platformKpis.All.plannedStoryPoints || 0);
  const ratio = scope === 'All' ? 1 : Number(metrics.kpis.plannedStoryPoints || 0) / Math.max(plannedAll, 1);
  const values = sourceValues.map((value) => Math.round(Number(value) * ratio));
  values[0] = Number(metrics.kpis.plannedStoryPoints || 0);
  const actual = values.map((remaining, index) => Object.freeze({
    date: null,
    label: `J${index + 1}`,
    capturedAtUtc: null,
    planned: index === 0 ? Number(metrics.kpis.plannedStoryPoints || 0) : null,
    delivered: null,
    remaining,
  }));
  if (actual.length < 2) return unavailable('insufficient_history', actual);

  const maximum = Math.max(Number(metrics.kpis.plannedStoryPoints || 0), ...values, 1);
  const ideal = values.map((_, index) => Object.freeze({
    date: null,
    label: `J${index + 1}`,
    remaining: maximum * (1 - (index / (values.length - 1))),
  }));

  return Object.freeze({
    available: true,
    reason: null,
    trackedDays: actual.length,
    actual: Object.freeze(actual),
    ideal: Object.freeze(ideal),
    mode: 'mock',
  });
}

function normalizeRealBurndown(value) {
  const source = value && typeof value === 'object' ? value : {};
  return Object.freeze({
    available: source.available === true,
    reason: source.reason || (source.available ? null : 'no_history'),
    trackedDays: Number(source.trackedDays || 0),
    actual: Object.freeze(Array.isArray(source.actual) ? [...source.actual] : []),
    ideal: Object.freeze(Array.isArray(source.ideal) ? [...source.ideal] : []),
    mode: 'real',
  });
}

export { buildMockBurndown, normalizeRealBurndown };
