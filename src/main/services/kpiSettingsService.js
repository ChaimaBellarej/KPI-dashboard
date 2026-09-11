const { getDataMode } = require('../config/dataSourceConfig');
const kpiSettingsRepository = require('../repositories/kpiSettingsRepository');
const thresholdRules = require('../../shared/kpiThresholdRules');

function validateProjectKey(projectKey) {
  const normalized = String(projectKey || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(normalized)) {
    const error = new Error('La clé du projet utilisée pour les paramètres KPI est invalide.');
    error.code = 'KPI_SETTINGS_PROJECT_INVALID';
    throw error;
  }
  return normalized;
}

function publicResult(mode, projectKey, record = null) {
  return Object.freeze({
    mode,
    projectKey,
    settings: record?.settings || null,
    versionId: record?.id || null,
    effectiveFromUtc: record?.effectiveFromUtc || null,
  });
}

async function getKpiSettings(projectKey) {
  const mode = getDataMode();
  if (mode === 'mock') return publicResult('mock', null);

  const normalizedProjectKey = validateProjectKey(projectKey);
  let record = await kpiSettingsRepository.getActiveSettings(normalizedProjectKey);
  if (!record) {
    record = await kpiSettingsRepository.saveSettings(normalizedProjectKey, thresholdRules.DEFAULTS);
  }
  return publicResult('real', normalizedProjectKey, record);
}

async function saveKpiSettings(projectKey, settings) {
  const mode = getDataMode();
  if (mode !== 'real') {
    const error = new Error("Les paramètres SQL ne sont pas actifs lorsque l'application utilise les mocks.");
    error.code = 'KPI_SETTINGS_SQL_DISABLED';
    throw error;
  }

  const normalizedProjectKey = validateProjectKey(projectKey);
  const normalizedSettings = thresholdRules.sanitize(settings);
  const record = await kpiSettingsRepository.saveSettings(normalizedProjectKey, normalizedSettings);
  return publicResult('real', normalizedProjectKey, record);
}

module.exports = Object.freeze({ getKpiSettings, saveKpiSettings });
