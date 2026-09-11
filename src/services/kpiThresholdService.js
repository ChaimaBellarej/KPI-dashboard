(function createKpiThresholdService() {
  const STORAGE_KEY = 'comdev-kpi-thresholds';
  const rules = window.KpiThresholdRules;
  let mode = 'mock';
  let projectKey = null;
  let status = 'ready';
  let lastError = null;

  function loadLocal() {
    try {
      return rules.sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
    } catch (error) {
      console.warn('Les seuils KPI enregistrés sont invalides.', error);
      return rules.clone();
    }
  }

  let thresholds = loadLocal();

  function persistLocal() {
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
      reliability: Object.freeze({ ...thresholds.reliability }),
      quality: Object.freeze({ ...thresholds.quality }),
    });
  }

  function getPersistenceInfo() {
    return Object.freeze({ mode, projectKey, status, lastError });
  }

  async function initialize(options = {}) {
    mode = options.mode === 'real' ? 'real' : 'mock';
    projectKey = mode === 'real' ? String(options.projectKey || '').trim().toUpperCase() : null;
    lastError = null;

    if (mode === 'mock') {
      thresholds = loadLocal();
      status = 'ready';
      return getThresholds();
    }

    thresholds = rules.clone();
    status = 'loading';
    try {
      const result = await window.electronAPI.getKpiSettings(projectKey);
      if (result?.mode !== 'real' || !result.settings) {
        const error = new Error('La configuration KPI SQL attendue est absente.');
        error.code = 'KPI_SETTINGS_SQL_MISSING';
        throw error;
      }
      thresholds = rules.sanitize(result.settings);
      status = 'ready';
      return getThresholds();
    } catch (error) {
      status = 'error';
      lastError = error.code || 'KPI_SETTINGS_SQL_UNAVAILABLE';
      throw error;
    }
  }

  async function update(partialThresholds = {}) {
    const nextThresholds = rules.merge(thresholds, partialThresholds);
    if (mode === 'mock') {
      thresholds = nextThresholds;
      persistLocal();
      notify();
      return getThresholds();
    }

    try {
      status = 'saving';
      const result = await window.electronAPI.saveKpiSettings(projectKey, nextThresholds);
      thresholds = rules.sanitize(result.settings);
      status = 'ready';
      lastError = null;
      notify();
      return getThresholds();
    } catch (error) {
      status = 'error';
      lastError = error.code || 'KPI_SETTINGS_SQL_SAVE_FAILED';
      throw error;
    }
  }

  async function reset() {
    const defaults = rules.clone();
    if (mode === 'mock') {
      thresholds = defaults;
      persistLocal();
      notify();
      return getThresholds();
    }
    return update(defaults);
  }

  function getDefaults() {
    return Object.freeze(rules.clone());
  }

  window.KpiThresholdService = Object.freeze({
    initialize,
    getThresholds,
    getDefaults,
    getPersistenceInfo,
    update,
    reset,
  });
}());
