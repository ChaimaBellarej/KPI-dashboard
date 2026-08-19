(function createKpiThresholdService() {
  const STORAGE_KEY = 'comdev-kpi-thresholds';
  const DEFAULTS = Object.freeze({
    completion: Object.freeze({ riskBelow: 75, targetAt: 85 }),
    blockage: Object.freeze({ criticalAbove: 8 }),
    load: Object.freeze({ overloadedAbove: 100, highAt: 90, balancedAt: 60 }),
    health: Object.freeze({ stableAt: 85, moderateAt: 70 }),
  });

  const clone = (value) => ({
    completion: { ...value.completion },
    blockage: { ...value.blockage },
    load: { ...value.load },
    health: { ...value.health },
  });

  function sanitize(value = {}) {
    const numberInRange = (candidate, fallback, min, max) => {
      const parsed = Number(candidate);
      return Number.isFinite(parsed) && parsed >= min && parsed <= max ? Math.round(parsed) : fallback;
    };
    const thresholds = clone(DEFAULTS);
    thresholds.completion.riskBelow = numberInRange(value.completion?.riskBelow, DEFAULTS.completion.riskBelow, 1, 99);
    thresholds.completion.targetAt = numberInRange(value.completion?.targetAt, DEFAULTS.completion.targetAt, 1, 100);
    thresholds.blockage.criticalAbove = numberInRange(value.blockage?.criticalAbove, DEFAULTS.blockage.criticalAbove, 0, 100);
    thresholds.load.overloadedAbove = numberInRange(value.load?.overloadedAbove, DEFAULTS.load.overloadedAbove, 50, 200);
    thresholds.load.highAt = Math.min(DEFAULTS.load.highAt, thresholds.load.overloadedAbove);
    thresholds.load.balancedAt = Math.min(DEFAULTS.load.balancedAt, thresholds.load.highAt);
    if (thresholds.completion.targetAt <= thresholds.completion.riskBelow) {
      thresholds.completion.targetAt = Math.min(100, thresholds.completion.riskBelow + 1);
    }
    return thresholds;
  }

  function load() {
    try {
      return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
    } catch (error) {
      console.warn('Les seuils KPI enregistrés sont invalides.', error);
      return clone(DEFAULTS);
    }
  }

  let thresholds = load();

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(thresholds));
    } catch (error) {
      console.warn('Impossible de mémoriser les seuils KPI.', error);
    }
  }

  function notify() {
    window.dispatchEvent(new CustomEvent('kpi-thresholds-change', { detail: getThresholds() }));
  }

  function getThresholds() {
    return Object.freeze({
      completion: Object.freeze({ ...thresholds.completion }),
      blockage: Object.freeze({ ...thresholds.blockage }),
      load: Object.freeze({ ...thresholds.load }),
      health: Object.freeze({ ...thresholds.health }),
    });
  }

  function update(partialThresholds = {}) {
    thresholds = sanitize({
      ...thresholds,
      ...partialThresholds,
      completion: { ...thresholds.completion, ...partialThresholds.completion },
      blockage: { ...thresholds.blockage, ...partialThresholds.blockage },
      load: { ...thresholds.load, ...partialThresholds.load },
    });
    persist();
    notify();
    return getThresholds();
  }

  function reset() {
    thresholds = clone(DEFAULTS);
    persist();
    notify();
    return getThresholds();
  }

  function getDefaults() {
    return Object.freeze(clone(DEFAULTS));
  }

  window.KpiThresholdService = Object.freeze({ getThresholds, getDefaults, update, reset });
}());
