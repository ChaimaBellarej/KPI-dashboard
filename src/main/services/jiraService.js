const { getJiraConfig, assertJiraConfig, getPublicJiraConfig } = require('../config/jiraConfig');
const {
  normalizeAccount,
  normalizeIssue,
  normalizeProject,
  normalizeSprint,
} = require('./jiraDataContract');

const REQUEST_TIMEOUT_MS = 15000;
const PAGE_SIZE = 100;

function createJiraError(status, payload) {
  const codes = {
    400: 'JIRA_BAD_REQUEST',
    401: 'JIRA_AUTH_FAILED',
    403: 'JIRA_FORBIDDEN',
    404: 'JIRA_NOT_FOUND',
    429: 'JIRA_RATE_LIMITED',
  };
  const messages = Array.isArray(payload?.errorMessages) ? payload.errorMessages : [];
  const fieldErrors = payload?.errors && typeof payload.errors === 'object' ? Object.values(payload.errors) : [];
  const detail = [...messages, ...fieldErrors].filter(Boolean).join(' ');
  const error = new Error(detail || `Jira a répondu avec le statut HTTP ${status}.`);
  error.code = codes[status] || 'JIRA_HTTP_ERROR';
  error.status = status;
  return error;
}

async function request(pathname, options = {}) {
  const config = assertJiraConfig(getJiraConfig());
  const url = new URL(pathname, `${config.baseUrl}/`);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;

  try {
    response = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${Buffer.from(`${config.email}:${config.apiToken}`).toString('base64')}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      redirect: 'error',
      signal: controller.signal,
    });
  } catch (cause) {
    const error = new Error(cause?.name === 'AbortError' ? 'La requête Jira a expiré.' : 'Jira est inaccessible depuis cette machine.');
    error.code = cause?.name === 'AbortError' ? 'JIRA_TIMEOUT' : 'JIRA_NETWORK_ERROR';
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
      const error = new Error('Jira a retourné une réponse JSON invalide.');
      error.code = 'JIRA_INVALID_RESPONSE';
      error.cause = cause;
      throw error;
    }
  }
  if (!response.ok) throw createJiraError(response.status, payload);
  return payload;
}

async function getPaginatedValues(pathname, query = {}) {
  const values = [];
  let startAt = 0;
  let isLast = false;
  while (!isLast) {
    const page = await request(pathname, { query: { ...query, startAt, maxResults: PAGE_SIZE } });
    const pageValues = Array.isArray(page?.values) ? page.values : [];
    values.push(...pageValues);
    const total = Number(page?.total);
    const hasTotal = page?.total !== null && page?.total !== undefined && Number.isFinite(total);
    // Jira may cap maxResults below the requested page size. Honour its pagination metadata.
    isLast = page?.isLast === true
      || pageValues.length === 0
      || (hasTotal && values.length >= total)
      || (page?.isLast !== false && !hasTotal
        && pageValues.length < (Number(page?.maxResults) || PAGE_SIZE));
    startAt += pageValues.length;
  }
  return values;
}

async function verifyAuthentication() {
  const account = await request('/rest/api/3/myself');
  if (!account?.accountId) {
    const error = new Error('Jira n’a retourné aucun compte authentifié.');
    error.code = 'JIRA_EMPTY_AUTH_RESPONSE';
    throw error;
  }
  return normalizeAccount(account);
}

async function getProjects() {
  return (await getPaginatedValues('/rest/api/3/project/search')).map(normalizeProject);
}

async function getFields() {
  const fields = await request('/rest/api/3/field');
  return Array.isArray(fields) ? fields : [];
}

function resolveFieldIds(fields, config) {
  const findField = (configuredValue, acceptedNames, schemaFragment) => fields.find((field) => (
    configuredValue && (field.id === configuredValue || field.name === configuredValue)
  )) || fields.find((field) => acceptedNames.includes(String(field.name || '').toLowerCase()))
    || fields.find((field) => schemaFragment && String(field.schema?.custom || '').includes(schemaFragment));
  return Object.freeze({
    storyPoints: findField(config.storyPointsField, ['story points', 'story point estimate'], 'story-points')?.id || null,
    sprint: findField(config.sprintField, ['sprint'], 'gh-sprint')?.id || null,
    epic: findField('', ['epic link', 'parent link'], 'gh-epic-link')?.id || null,
  });
}

async function getBoards(projectKey) {
  return getPaginatedValues('/rest/agile/1.0/board', { projectKeyOrId: projectKey });
}

async function getSprints(boardId) {
  if (!boardId) return [];
  return (await getPaginatedValues(`/rest/agile/1.0/board/${encodeURIComponent(boardId)}/sprint`)).map(normalizeSprint);
}

async function discoverBoardSprints(boards) {
  let emptyBoard = null;
  for (const board of boards) {
    try {
      // A board type (including "simple") is not proof of sprint support.
      const sprints = await getSprints(board.id);
      if (sprints.length) return { board, sprints };
      emptyBoard ||= board;
    } catch (error) {
      console.warn(
        `[Jira] Sprints du tableau ${board.id} inaccessibles (${error.code || 'JIRA_ERROR'}).`,
      );
      // Only board-specific failures justify trying the next candidate.
      // Do not multiply requests after an authentication, network or rate-limit failure.
      if (![400, 403, 404].includes(error.status)) break;
    }
  }
  return { board: emptyBoard || boards[0] || null, sprints: [] };
}

async function searchIssues(jql, fieldIds) {
  const issues = [];
  const fields = [
    'summary', 'status', 'assignee', 'reporter', 'priority', 'labels', 'issuetype',
    'created', 'updated', 'resolutiondate', 'description', 'parent',
    fieldIds.storyPoints, fieldIds.sprint, fieldIds.epic,
  ].filter(Boolean);
  let nextPageToken;

  do {
    const page = await request('/rest/api/3/search/jql', {
      method: 'POST',
      body: { jql, fields, maxResults: PAGE_SIZE, ...(nextPageToken ? { nextPageToken } : {}) },
    });
    const pageIssues = Array.isArray(page?.issues) ? page.issues : [];
    issues.push(...pageIssues);
    nextPageToken = page?.nextPageToken || null;
    if (!pageIssues.length) nextPageToken = null;
  } while (nextPageToken);

  return issues;
}

function escapeJqlValue(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function buildSprintFallback(issues) {
  const sprintByKey = new Map();

  issues.forEach((issue) => {
    (issue.sprints || []).forEach((sprint) => {
      if (sprint.id === null && !sprint.name) return;
      const key = sprint.id !== null ? `id:${sprint.id}` : `name:${sprint.name.toLowerCase()}`;
      const current = sprintByKey.get(key);

      if (!current) {
        sprintByKey.set(key, sprint);
        return;
      }

      sprintByKey.set(key, normalizeSprint({
        id: current.id ?? sprint.id,
        name: current.name || sprint.name,
        state: current.state || sprint.state,
        goal: current.goal || sprint.goal,
        startDate: current.startDate || sprint.startDate,
        endDate: current.endDate || sprint.endDate,
        completeDate: current.completeDate || sprint.completeDate,
        originBoardId: current.boardId ?? sprint.boardId,
      }));
    });
  });

  return [...sprintByKey.values()];
}

async function getProjectData(requestedProjectKey) {
  const config = assertJiraConfig(getJiraConfig());
  const [projects, fields] = await Promise.all([getProjects(), getFields()]);
  if (!projects.length) {
    const error = new Error('Aucun projet Jira accessible avec ce compte.');
    error.code = 'JIRA_EMPTY_PROJECTS';
    throw error;
  }
  const projectKey = requestedProjectKey || config.projectKey;
  const project = projectKey
    ? projects.find((item) => item.key?.toLowerCase() === projectKey.toLowerCase())
    : projects[0];
  if (!project) {
    const error = new Error(`Le projet Jira ${projectKey} est introuvable ou inaccessible.`);
    error.code = 'JIRA_PROJECT_NOT_FOUND';
    throw error;
  }

  const fieldIds = resolveFieldIds(fields, config);
  let boards = [];
  let boardsRequestSucceeded = false;
  try {
    boards = await getBoards(project.key);
    boardsRequestSucceeded = true;
  } catch (error) {
    console.warn(
      `[Jira] Impossible de récupérer les boards Agile (${error.code || error.message}). `
      + 'La récupération des tickets continue et le fallback Sprint sera utilisé si possible.',
    );
  }
  const configuredBoard = config.boardId
    ? boards.find((board) => String(board.id) === String(config.boardId))
    : null;
  if (config.boardId && boardsRequestSucceeded && !configuredBoard) {
    const error = new Error(`Le tableau Jira ${config.boardId} est introuvable pour le projet ${project.key}.`);
    error.code = 'JIRA_BOARD_NOT_FOUND';
    throw error;
  }

  // Keep the former Scrum preference and single-board scope. An explicit choice is never bypassed.
  const candidates = config.boardId
    ? [configuredBoard].filter(Boolean)
    : [...boards.filter((board) => board.type === 'scrum'), ...boards.filter((board) => board.type !== 'scrum')];
  const [discovery, rawIssues] = await Promise.all([
    discoverBoardSprints(candidates),
    searchIssues(`project = "${escapeJqlValue(project.key)}" ORDER BY created DESC`, fieldIds),
  ]);
  const { board: selectedBoard, sprints: agileSprints } = discovery;
  const normalizedIssues = rawIssues.map((issue) => normalizeIssue(issue, fieldIds));
  const epics = normalizedIssues.filter((issue) => issue.isEpic);
  const tickets = normalizedIssues.filter((issue) => !issue.isEpic);
  const fallbackSprints = agileSprints.length ? [] : buildSprintFallback(tickets);
  const sprints = agileSprints.length ? agileSprints : fallbackSprints;

  return Object.freeze({
    source: 'jira',
    project,
    epics: Object.freeze(epics),
    sprints: Object.freeze(sprints),
    tickets: Object.freeze(tickets),
    retrievedAt: new Date().toISOString(),
    metadata: Object.freeze({
      boardId: selectedBoard?.id || null,
      sprintSource: agileSprints.length ? 'agile-api' : 'issue-field-fallback',
      storyPointsField: fieldIds.storyPoints,
      sprintField: fieldIds.sprint,
      epicField: fieldIds.epic,
    }),
  });
}

function getConfigurationStatus() {
  return getPublicJiraConfig();
}

module.exports = Object.freeze({
  getConfigurationStatus,
  verifyAuthentication,
  getProjects,
  getBoards,
  getSprints,
  searchIssues,
  getProjectData,
});
