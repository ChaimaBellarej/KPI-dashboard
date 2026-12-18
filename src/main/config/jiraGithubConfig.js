function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseUserMappings(value) {
  const raw = clean(value);
  if (!raw) return Object.freeze({});

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    const error = new Error('JIRA_GITHUB_USER_MAP doit être un objet JSON {"accountId":"github-login"}.');
    error.code = 'JIRA_GITHUB_USER_MAP_INVALID';
    error.cause = cause;
    throw error;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const error = new Error('JIRA_GITHUB_USER_MAP doit être un objet JSON.');
    error.code = 'JIRA_GITHUB_USER_MAP_INVALID';
    throw error;
  }

  const mappings = {};
  Object.entries(parsed).forEach(([accountId, githubLogin]) => {
    const cleanAccountId = clean(accountId);
    const cleanGithubLogin = clean(githubLogin);
    if (!cleanAccountId || !cleanGithubLogin) {
      const error = new Error('Chaque association Jira/GitHub doit contenir un accountId et un login non vides.');
      error.code = 'JIRA_GITHUB_USER_MAP_INVALID';
      throw error;
    }
    mappings[cleanAccountId] = cleanGithubLogin;
  });

  return Object.freeze(mappings);
}

function getJiraGithubConfig(environment = process.env) {
  const userMappings = parseUserMappings(environment.JIRA_GITHUB_USER_MAP);
  return Object.freeze({ userMappings });
}

module.exports = Object.freeze({ getJiraGithubConfig, parseUserMappings });
