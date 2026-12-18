const {
  getGitHubConfig,
  assertGitHubConfig,
  getPublicGitHubConfig,
} = require('../config/githubConfig');
const {
  normalizeRepository,
  normalizeBranch,
  normalizeCommit,
  normalizePullRequest,
} = require('./githubDataContract');

const REQUEST_TIMEOUT_MS = 15000;
const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const API_VERSION = '2026-03-10';

function createGitHubError(status, payload) {
  const codes = {
    401: 'GITHUB_AUTH_FAILED',
    403: 'GITHUB_FORBIDDEN',
    404: 'GITHUB_NOT_FOUND',
    409: 'GITHUB_CONFLICT',
    422: 'GITHUB_INVALID_REQUEST',
    429: 'GITHUB_RATE_LIMITED',
  };
  const detail = typeof payload?.message === 'string' ? payload.message : '';
  const error = new Error(detail || `GitHub a répondu avec le statut HTTP ${status}.`);
  error.code = codes[status] || 'GITHUB_HTTP_ERROR';
  error.status = status;
  return error;
}

async function request(pathname, options = {}) {
  const config = assertGitHubConfig(getGitHubConfig());
  const url = new URL(pathname, `${config.apiUrl}/`);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;

  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${config.token}`,
        'X-GitHub-Api-Version': API_VERSION,
      },
      redirect: 'error',
      signal: controller.signal,
    });
  } catch (cause) {
    const error = new Error(
      cause?.name === 'AbortError'
        ? 'La requête GitHub a expiré.'
        : 'GitHub est inaccessible depuis cette machine.',
    );
    error.code = cause?.name === 'AbortError' ? 'GITHUB_TIMEOUT' : 'GITHUB_NETWORK_ERROR';
    error.cause = cause;
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const responseText = await response.text();
  let payload = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch (cause) {
      const error = new Error('GitHub a retourné une réponse JSON invalide.');
      error.code = 'GITHUB_INVALID_RESPONSE';
      error.cause = cause;
      throw error;
    }
  }

  if (!response.ok) throw createGitHubError(response.status, payload);
  return payload;
}

function getRepositoryPath() {
  const config = assertGitHubConfig(getGitHubConfig());
  return `/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repository)}`;
}

async function getPaginatedItems(pathname, query = {}) {
  const items = [];
  let page = 1;

  while (page <= MAX_PAGES) {
    const payload = await request(pathname, {
      query: { ...query, per_page: PAGE_SIZE, page },
    });
    const pageItems = Array.isArray(payload) ? payload : [];
    items.push(...pageItems);
    if (pageItems.length < PAGE_SIZE) break;
    page += 1;
  }

  return items;
}

async function verifyAuthentication() {
  const account = await request('/user');
  if (!account?.login) {
    const error = new Error('GitHub n’a retourné aucun compte authentifié.');
    error.code = 'GITHUB_EMPTY_AUTH_RESPONSE';
    throw error;
  }
  return Object.freeze({
    id: account.id ?? null,
    login: account.login,
    name: account.name || null,
  });
}

async function getRepository() {
  const repository = await request(getRepositoryPath());
  if (!repository?.full_name) {
    const error = new Error('GitHub n’a retourné aucun dépôt exploitable.');
    error.code = 'GITHUB_EMPTY_REPOSITORY_RESPONSE';
    throw error;
  }
  return normalizeRepository(repository);
}

async function getBranches(projectKey = null) {
  const branches = await getPaginatedItems(`${getRepositoryPath()}/branches`);
  return branches.map((branch) => normalizeBranch(branch, projectKey));
}

async function getCommits(projectKey = null) {
  try {
    const commits = await getPaginatedItems(`${getRepositoryPath()}/commits`);
    return commits.map((commit) => normalizeCommit(commit, projectKey));
  } catch (error) {
    if (error.status === 409) return [];
    throw error;
  }
}

async function getPullRequestReviews(pullRequestNumber) {
  if (!Number.isInteger(Number(pullRequestNumber))) return [];
  return getPaginatedItems(
    `${getRepositoryPath()}/pulls/${encodeURIComponent(pullRequestNumber)}/reviews`,
  );
}

async function getPullRequests(projectKey = null) {
  const pullRequests = await getPaginatedItems(`${getRepositoryPath()}/pulls`, { state: 'all' });
  const normalizedPullRequests = [];

  for (const pullRequest of pullRequests) {
    const number = pullRequest.number;
    const [details, reviews] = await Promise.all([
      request(`${getRepositoryPath()}/pulls/${encodeURIComponent(number)}`),
      getPullRequestReviews(number),
    ]);
    normalizedPullRequests.push(normalizePullRequest(details || pullRequest, reviews, projectKey));
  }

  return normalizedPullRequests;
}

function collectContributors(commits, pullRequests) {
  return [...new Set([
    ...commits.map((commit) => commit.author),
    ...pullRequests.map((pullRequest) => pullRequest.author),
  ].filter(Boolean))];
}

function collectReviewers(pullRequests) {
  return [...new Set(pullRequests.flatMap((pullRequest) => pullRequest.reviewers))];
}

async function getRepositoryData(projectKey = null) {
  const [repository, branches, commits, pullRequests] = await Promise.all([
    getRepository(),
    getBranches(projectKey),
    getCommits(projectKey),
    getPullRequests(projectKey),
  ]);
  const authors = collectContributors(commits, pullRequests);
  const reviewers = collectReviewers(pullRequests);

  return Object.freeze({
    source: 'github',
    repository,
    branches: Object.freeze(branches),
    commits: Object.freeze(commits),
    pullRequests: Object.freeze(pullRequests),
    retrievedAt: new Date().toISOString(),
    stats: Object.freeze({
      branches: branches.length,
      commits: commits.length,
      pullRequests: pullRequests.length,
      mergedPullRequests: pullRequests.filter((pullRequest) => pullRequest.merged).length,
      linkedBranches: branches.filter((branch) => branch.jiraKey).length,
      linkedCommits: commits.filter((commit) => commit.jiraKey).length,
      linkedPullRequests: pullRequests.filter((pullRequest) => pullRequest.jiraKey).length,
      authors: Object.freeze(authors),
      reviewers: Object.freeze(reviewers),
    }),
    metadata: Object.freeze({
      pageSize: PAGE_SIZE,
      maxPages: MAX_PAGES,
    }),
  });
}

function getConfigurationStatus() {
  return getPublicGitHubConfig();
}

module.exports = Object.freeze({
  getConfigurationStatus,
  verifyAuthentication,
  getRepository,
  getBranches,
  getCommits,
  getPullRequests,
  getPullRequestReviews,
  getRepositoryData,
});
