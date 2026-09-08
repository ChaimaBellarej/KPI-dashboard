const COLLECTION_KEYS = Object.freeze([
  'epics',
  'sprints',
  'tickets',
  'developers',
  'testers',
  'pullRequests',
  'bugs',
  'bugTrend',
  'velocityHistory',
]);

function normalizeDashboardData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    const error = new TypeError('La source de données doit retourner un objet.');
    error.code = 'INVALID_DATA_SOURCE';
    throw error;
  }

  const normalized = {
    currentSprint: value.currentSprint && typeof value.currentSprint === 'object'
      ? { ...value.currentSprint }
      : null,
    teamSprintStats: value.teamSprintStats && typeof value.teamSprintStats === 'object'
      ? { ...value.teamSprintStats }
      : {},
  };

  COLLECTION_KEYS.forEach((key) => {
    normalized[key] = Array.isArray(value[key]) ? value[key] : [];
  });

  if (!normalized.currentSprint?.id) {
    const error = new TypeError('Le sprint courant est absent de la source de données.');
    error.code = 'INVALID_CURRENT_SPRINT';
    throw error;
  }

  return normalized;
}

module.exports = Object.freeze({ COLLECTION_KEYS, normalizeDashboardData });
