function clean(value) {
  return String(value || '').trim();
}

function normalizeBaseUrl(value) {
  return clean(value).replace(/\/+$/, '');
}

function getJiraConfig(environment = process.env) {
  const config = {
    baseUrl: normalizeBaseUrl(environment.JIRA_BASE_URL),
    email: clean(environment.JIRA_EMAIL),
    apiToken: clean(environment.JIRA_API_TOKEN),
    projectKey: clean(environment.JIRA_PROJECT_KEY),
    boardId: clean(environment.JIRA_BOARD_ID),
    storyPointsField: clean(environment.JIRA_STORY_POINTS_FIELD),
    sprintField: clean(environment.JIRA_SPRINT_FIELD),
  };
  const missing = [];
  if (!config.baseUrl) missing.push('JIRA_BASE_URL');
  if (!config.email) missing.push('JIRA_EMAIL');
  if (!config.apiToken) missing.push('JIRA_API_TOKEN');
  return Object.freeze({ ...config, configured: missing.length === 0, missing: Object.freeze(missing) });
}

function assertJiraConfig(config = getJiraConfig()) {
  if (!config.configured) {
    const error = new Error(`Configuration Jira incomplète : ${config.missing.join(', ')}`);
    error.code = 'JIRA_CONFIG_MISSING';
    throw error;
  }
  try {
    const url = new URL(config.baseUrl);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('URL non sécurisée');
  } catch (cause) {
    const error = new Error('JIRA_BASE_URL doit être une URL HTTPS valide sans identifiants intégrés.');
    error.code = 'JIRA_INVALID_URL';
    error.cause = cause;
    throw error;
  }
  return config;
}

function getPublicJiraConfig(environment = process.env) {
  const config = getJiraConfig(environment);
  return Object.freeze({
    configured: config.configured,
    missing: config.missing,
    projectKey: config.projectKey || null,
    boardId: config.boardId || null,
  });
}

module.exports = Object.freeze({ getJiraConfig, assertJiraConfig, getPublicJiraConfig });
