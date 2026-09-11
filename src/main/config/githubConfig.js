const GITHUB_API_URL = 'https://api.github.com';

function clean(value) {
  return String(value || '').trim();
}

function getGitHubConfig(environment = process.env) {
  const config = {
    apiUrl: GITHUB_API_URL,
    token: clean(environment.GITHUB_TOKEN),
    owner: clean(environment.GITHUB_OWNER),
    repository: clean(environment.GITHUB_REPO),
  };
  const missing = [];
  if (!config.token) missing.push('GITHUB_TOKEN');
  if (!config.owner) missing.push('GITHUB_OWNER');
  if (!config.repository) missing.push('GITHUB_REPO');

  return Object.freeze({
    ...config,
    configured: missing.length === 0,
    missing: Object.freeze(missing),
  });
}

function assertGitHubConfig(config = getGitHubConfig()) {
  if (!config.configured) {
    const error = new Error(`Configuration GitHub incomplète : ${config.missing.join(', ')}`);
    error.code = 'GITHUB_CONFIG_MISSING';
    throw error;
  }

  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(config.owner)) {
    const error = new Error('GITHUB_OWNER contient un identifiant invalide.');
    error.code = 'GITHUB_INVALID_OWNER';
    throw error;
  }

  if (!/^[A-Za-z0-9._-]+$/.test(config.repository)) {
    const error = new Error('GITHUB_REPO contient un nom invalide.');
    error.code = 'GITHUB_INVALID_REPOSITORY';
    throw error;
  }

  return config;
}

function getPublicGitHubConfig(environment = process.env) {
  const config = getGitHubConfig(environment);
  return Object.freeze({
    configured: config.configured,
    missing: config.missing,
    owner: config.owner || null,
    repository: config.repository || null,
  });
}

module.exports = Object.freeze({
  getGitHubConfig,
  assertGitHubConfig,
  getPublicGitHubConfig,
});
