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
    thresholds.completion.riskBelow = numberInRange(value.completion?.riskBelow, DEFAULTS.completion.riskBelow, 1, 99);
    thresholds.completion.targetAt = numberInRange(value.completion?.targetAt, DEFAULTS.completion.targetAt, 1, 100);
    thresholds.blockage.criticalAbove = numberInRange(value.blockage?.criticalAbove, DEFAULTS.blockage.criticalAbove, 0, 100);
    thresholds.load.overloadedAbove = numberInRange(value.load?.overloadedAbove, DEFAULTS.load.overloadedAbove, 50, 200);
    thresholds.load.highAt = Math.min(DEFAULTS.load.highAt, thresholds.load.overloadedAbove);
    thresholds.load.balancedAt = Math.min(DEFAULTS.load.balancedAt, thresholds.load.highAt);
    thresholds.reliability.stableAt = numberInRange(value.reliability?.stableAt, DEFAULTS.reliability.stableAt, 1, 100);
    thresholds.reliability.criticalBelow = numberInRange(value.reliability?.criticalBelow, DEFAULTS.reliability.criticalBelow, 0, 99);
    thresholds.quality.targetAt = numberInRange(value.quality?.targetAt, DEFAULTS.quality.targetAt, 1, 100);
    thresholds.quality.riskBelow = numberInRange(value.quality?.riskBelow, DEFAULTS.quality.riskBelow, 0, 99);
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

  return Object.freeze({ DEFAULTS, clone, sanitize, merge, toPersistenceValues, fromPersistenceValues });
}));
