(function initializeKpiThresholdRules(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KpiThresholdRules = api;
}(typeof window !== 'undefined' ? window : null, function createKpiThresholdRules() {
  const DEFAULTS = Object.freeze({
    completion: Object.freeze({ riskBelow: 75, targetAt: 85 }),
    blockage: Object.freeze({ criticalAbove: 8 }),
    load: Object.freeze({ overloadedAbove: 100, highAt: 90, balancedAt: 60 }),
    health: Object.freeze({ stableAt: 85, moderateAt: 70 }),
    reliability: Object.freeze({ stableAt: 85, criticalBelow: 70 }),
    quality: Object.freeze({ targetAt: 95, riskBelow: 85 }),
  });
  const BOUNDS = Object.freeze({
    'completion.riskBelow': Object.freeze({ min: 1, max: 99 }),
    'completion.targetAt': Object.freeze({ min: 1, max: 100 }),
    'blockage.criticalAbove': Object.freeze({ min: 0, max: 100 }),
    'reliability.criticalBelow': Object.freeze({ min: 0, max: 99 }),
    'reliability.stableAt': Object.freeze({ min: 1, max: 100 }),
    'quality.riskBelow': Object.freeze({ min: 0, max: 99 }),
    'quality.targetAt': Object.freeze({ min: 1, max: 100 }),
    'load.overloadedAbove': Object.freeze({ min: 50, max: 200 }),
  });

  function clone(value = DEFAULTS) {
    return {
      completion: { ...value.completion },
      blockage: { ...value.blockage },
      load: { ...value.load },
      health: { ...value.health },
      reliability: { ...value.reliability },
      quality: { ...value.quality },
    };
  }

  function sanitize(value = {}) {
    const numberInRange = (candidate, fallback, min, max) => {
      const parsed = Number(candidate);
      return Number.isFinite(parsed) && parsed >= min && parsed <= max ? Math.round(parsed) : fallback;
    };
    const thresholds = clone(DEFAULTS);
    thresholds.completion.riskBelow = numberInRange(value.completion?.riskBelow, DEFAULTS.completion.riskBelow, BOUNDS['completion.riskBelow'].min, BOUNDS['completion.riskBelow'].max);
    thresholds.completion.targetAt = numberInRange(value.completion?.targetAt, DEFAULTS.completion.targetAt, BOUNDS['completion.targetAt'].min, BOUNDS['completion.targetAt'].max);
    thresholds.blockage.criticalAbove = numberInRange(value.blockage?.criticalAbove, DEFAULTS.blockage.criticalAbove, BOUNDS['blockage.criticalAbove'].min, BOUNDS['blockage.criticalAbove'].max);
    thresholds.load.overloadedAbove = numberInRange(value.load?.overloadedAbove, DEFAULTS.load.overloadedAbove, BOUNDS['load.overloadedAbove'].min, BOUNDS['load.overloadedAbove'].max);
    thresholds.load.highAt = Math.min(DEFAULTS.load.highAt, thresholds.load.overloadedAbove);
    thresholds.load.balancedAt = Math.min(DEFAULTS.load.balancedAt, thresholds.load.highAt);
    thresholds.reliability.stableAt = numberInRange(value.reliability?.stableAt, DEFAULTS.reliability.stableAt, BOUNDS['reliability.stableAt'].min, BOUNDS['reliability.stableAt'].max);
    thresholds.reliability.criticalBelow = numberInRange(value.reliability?.criticalBelow, DEFAULTS.reliability.criticalBelow, BOUNDS['reliability.criticalBelow'].min, BOUNDS['reliability.criticalBelow'].max);
    thresholds.quality.targetAt = numberInRange(value.quality?.targetAt, DEFAULTS.quality.targetAt, BOUNDS['quality.targetAt'].min, BOUNDS['quality.targetAt'].max);
    thresholds.quality.riskBelow = numberInRange(value.quality?.riskBelow, DEFAULTS.quality.riskBelow, BOUNDS['quality.riskBelow'].min, BOUNDS['quality.riskBelow'].max);
    if (thresholds.completion.targetAt <= thresholds.completion.riskBelow) {
      thresholds.completion.targetAt = Math.min(100, thresholds.completion.riskBelow + 1);
    }
    if (thresholds.reliability.stableAt <= thresholds.reliability.criticalBelow) {
      thresholds.reliability.stableAt = Math.min(100, thresholds.reliability.criticalBelow + 1);
    }
    if (thresholds.quality.targetAt <= thresholds.quality.riskBelow) {
      thresholds.quality.targetAt = Math.min(100, thresholds.quality.riskBelow + 1);
    }
    return thresholds;
  }

  function validate(value = {}) {
    const errors = {};
    const read = (path) => path.split('.').reduce((current, key) => current?.[key], value);
    Object.entries(BOUNDS).forEach(([path, bounds]) => {
      const candidate = read(path);
      const parsed = Number(candidate);
      if (candidate === '' || candidate === null || candidate === undefined || !Number.isInteger(parsed)
        || parsed < bounds.min || parsed > bounds.max) {
        errors[path] = `Saisissez un entier compris entre ${bounds.min} et ${bounds.max}.`;
      }
    });
    const relation = (targetPath, riskPath, message) => {
      if (errors[targetPath] || errors[riskPath]) return;
      if (Number(read(targetPath)) <= Number(read(riskPath))) errors[targetPath] = message;
    };
    relation('completion.targetAt', 'completion.riskBelow', 'L’objectif doit être supérieur au seuil minimal.');
    relation('reliability.stableAt', 'reliability.criticalBelow', 'L’objectif doit être supérieur au seuil critique.');
    relation('quality.targetAt', 'quality.riskBelow', 'L’objectif doit être supérieur au seuil critique.');
    return Object.freeze({ valid: Object.keys(errors).length === 0, errors: Object.freeze(errors) });
  }

  function merge(current, partial = {}) {
    return sanitize({
      ...current,
      ...partial,
      completion: { ...current.completion, ...partial.completion },
      blockage: { ...current.blockage, ...partial.blockage },
      load: { ...current.load, ...partial.load },
      health: { ...current.health, ...partial.health },
      reliability: { ...current.reliability, ...partial.reliability },
      quality: { ...current.quality, ...partial.quality },
    });
  }

  function toPersistenceValues(value) {
    const thresholds = sanitize(value);
    return Object.freeze({
      CompletionRiskBelow: thresholds.completion.riskBelow,
      CompletionTargetAt: thresholds.completion.targetAt,
      BlockageCriticalAbove: thresholds.blockage.criticalAbove,
      ReliabilityCriticalBelow: thresholds.reliability.criticalBelow,
      ReliabilityStableAt: thresholds.reliability.stableAt,
      QualityRiskBelow: thresholds.quality.riskBelow,
      QualityTargetAt: thresholds.quality.targetAt,
      LoadOverloadedAbove: thresholds.load.overloadedAbove,
    });
  }

  function fromPersistenceValues(row = {}) {
    return sanitize({
      completion: {
        riskBelow: row.CompletionRiskBelow,
        targetAt: row.CompletionTargetAt,
      },
      blockage: { criticalAbove: row.BlockageCriticalAbove },
      reliability: {
        criticalBelow: row.ReliabilityCriticalBelow,
        stableAt: row.ReliabilityStableAt,
      },
      quality: {
        riskBelow: row.QualityRiskBelow,
        targetAt: row.QualityTargetAt,
      },
      load: { overloadedAbove: row.LoadOverloadedAbove },
    });
  }

  return Object.freeze({ DEFAULTS, BOUNDS, clone, sanitize, validate, merge, toPersistenceValues, fromPersistenceValues });
}));
