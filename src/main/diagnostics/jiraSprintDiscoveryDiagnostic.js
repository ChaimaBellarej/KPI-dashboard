// Offline: intercept every HTTP request; no .env, Electron, SQL or external API.
const assert = require('node:assert/strict');
const jira = require('../services/jiraService');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const fakeData = require('../../services/fakeDataService');

const active = { id: 2, name: 'Active', state: 'active', startDate: '2026-09-07T00:00:00Z', endDate: '2026-09-21T00:00:00Z', originBoardId: 1 };
const future = { id: 1, name: 'Future', state: 'future', originBoardId: 1 };
const closed = { id: 3, name: 'Closed', state: 'closed', startDate: '2026-08-01T00:00:00Z', endDate: '2026-08-14T00:00:00Z', completeDate: '2026-08-14T15:00:00Z' };
const issue = { key: 'TEST-1', fields: {
  summary: 'Ticket', issuetype: { name: 'Story' }, status: { name: 'Done', statusCategory: { key: 'done' } },
  parent: { key: 'TEST-E1' }, points: 3, sprint: [active], labels: ['web'],
} };
const environment = {
  JIRA_BASE_URL: 'https://jira.example.invalid', JIRA_EMAIL: 'fixture@example.invalid', JIRA_API_TOKEN: 'fixture-only',
  JIRA_PROJECT_KEY: 'TEST', JIRA_BOARD_ID: '', JIRA_STORY_POINTS_FIELD: '', JIRA_SPRINT_FIELD: '',
};

async function fixture(options = {}) {
  const calls = [];
  const boards = options.boards ?? [{ id: 1, type: 'simple' }];
  const issues = options.issues ?? [issue];
  process.env.JIRA_BOARD_ID = options.configuredBoard || '';
  global.fetch = async (input, init = {}) => {
    const url = new URL(input);
    assert.equal(url.origin, environment.JIRA_BASE_URL);
    const path = url.pathname;
    calls.push(path + url.search);
    const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
    const page = (values) => {
      const startAt = Number(url.searchParams.get('startAt') || 0);
      const maxResults = options.pageSize || 100;
      const metadata = options.totalOnly ? { total: values.length } : { isLast: startAt + maxResults >= values.length };
      return response({ values: values.slice(startAt, startAt + maxResults), startAt, maxResults, ...metadata });
    };
    if (path === '/rest/api/3/search/jql') {
      assert.equal(init.method, 'POST'); // Read-only search, not a Jira mutation.
      assert.match(JSON.parse(init.body).jql, /^project = "TEST" /);
      return response({ issues, isLast: true });
    }
    assert.equal(init.method, 'GET');
    if (path === '/rest/api/3/project/search') return page([{ id: '10', key: 'TEST' }]);
    if (path === '/rest/api/3/field') return response(options.noFields ? [] : [{ id: 'points', name: 'Story Points' }, { id: 'sprint', name: 'Sprint' }]);
    if (path === '/rest/agile/1.0/board') {
      assert.equal(url.searchParams.get('projectKeyOrId'), 'TEST');
      assert.equal(url.searchParams.has('type'), false);
      return options.boardsError ? response({}, options.boardsError) : page(boards);
    }
    const match = path.match(/^\/rest\/agile\/1\.0\/board\/(\d+)\/sprint$/);
    assert.ok(match, 'Unexpected endpoint');
    const failure = options.failures?.[match[1]];
    if (failure === 'network') throw new TypeError('Fixture offline');
    if (failure) return response({}, failure);
    return page(options.sprints?.[match[1]] ?? [active, future]);
  };
  const data = await jira.getProjectData();
  return { data, calls, sprintCalls: calls.filter((path) => /\/board\/\d+\/sprint/.test(path)) };
}

async function run() {
  const savedEnv = Object.fromEntries(Object.keys(environment).map((key) => [key, process.env[key]]));
  const savedFetch = global.fetch;
  const savedWarn = console.warn;
  const mockBefore = JSON.stringify(fakeData.getDashboardData());
  Object.assign(process.env, environment);
  console.warn = () => {};
  let passed = 0;
  async function check(label, test) { await test(); passed += 1; console.log(`PASS ${label}`); }
  try {
    await check('simple: accessible active/future sprints, dates and ticket associations preserved', async () => {
      const { data } = await fixture();
      assert.equal(data.metadata.boardId, 1);
      assert.equal(data.metadata.sprintSource, 'agile-api');
      assert.deepEqual(data.sprints.map((s) => [s.id, s.state]), [[2, 'active'], [1, 'future']]);
      assert.equal(data.sprints[0].endDate, active.endDate);
      assert.equal(data.sprints[1].startDate, null);
      assert.equal(data.sprints[1].endDate, null);
      assert.deepEqual(data.tickets[0].sprintIds, [2]);
      const dashboard = toDashboardData(data);
      assert.equal(dashboard.currentSprint.id, '2');
      assert.equal(dashboard.sprints.length, 2);
      assert.equal(dashboard.tickets[0].points, 3);
    });
    await check('Scrum preference retained even when simple is listed first', async () => {
      const result = await fixture({ boards: [{ id: 1, type: 'simple' }, { id: 2, type: 'scrum' }] });
      assert.equal(result.data.metadata.boardId, 2);
      assert.equal(result.sprintCalls.length, 1);
    });
    await check('unsupported board does not hide another accessible board', async () => {
      const result = await fixture({ boards: [{ id: 1, type: 'kanban' }, { id: 2, type: 'simple' }], failures: { 1: 400 } });
      assert.equal(result.data.metadata.boardId, 2);
      assert.equal(result.data.sprints.length, 2);
    });
    await check('empty board does not hide another board with sprints', async () => {
      const result = await fixture({ boards: [{ id: 1, type: 'scrum' }, { id: 2, type: 'simple' }], sprints: { 1: [] } });
      assert.equal(result.data.metadata.boardId, 2);
    });
    await check('explicit board respected, with no switch on unsupported sprint API', async () => {
      const result = await fixture({ boards: [{ id: 1, type: 'simple' }, { id: 2, type: 'scrum' }], configuredBoard: '1', failures: { 1: 400 } });
      assert.equal(result.sprintCalls.length, 1);
      assert.equal(result.data.metadata.boardId, 1);
      assert.equal(result.data.metadata.sprintSource, 'issue-field-fallback');
    });
    await check('unknown explicit board rejected', async () => {
      await assert.rejects(fixture({ configuredBoard: '99' }), { code: 'JIRA_BOARD_NOT_FOUND' });
    });
    for (const failure of [400, 403, 404, 429, 'network']) {
      await check(`Sprint fallback preserved after ${failure}`, async () => {
        const { data } = await fixture({ failures: { 1: failure } });
        assert.equal(data.metadata.sprintSource, 'issue-field-fallback');
        assert.equal(data.sprints.length, 1);
        assert.equal(data.sprints[0].endDate, active.endDate);
        assert.deepEqual(data.tickets[0].sprintIds, [2]);
      });
    }
    await check('rate limit stops board probes', async () => {
      const result = await fixture({ boards: [{ id: 1, type: 'scrum' }, { id: 2, type: 'simple' }], failures: { 1: 429 } });
      assert.equal(result.sprintCalls.length, 1);
    });
    await check('board discovery denied: field fallback still available', async () => {
      const result = await fixture({ boardsError: 403 });
      assert.equal(result.sprintCalls.length, 0);
      assert.equal(result.data.sprints.length, 1);
    });
    await check('no boards and no sprint field: no invented sprint', async () => {
      const { data } = await fixture({ boards: [], noFields: true });
      assert.deepEqual(data.sprints, []);
      assert.deepEqual(data.tickets[0].sprintIds, []);
    });
    await check('empty API: deduplicated field fallback', async () => {
      const { data } = await fixture({ sprints: { 1: [] }, issues: [issue, { ...issue, key: 'TEST-2' }] });
      assert.equal(data.sprints.length, 1);
    });
    for (const totalOnly of [false, true]) {
      await check(`server-capped pagination (${totalOnly ? 'total' : 'isLast'}): boards and sprints`, async () => {
        const result = await fixture({ pageSize: 1, totalOnly, boards: [{ id: 1, type: 'kanban' }, { id: 2, type: 'simple' }], failures: { 1: 400 }, sprints: { 2: [closed, active, future] } });
        assert.equal(result.data.metadata.boardId, 2);
        assert.deepEqual(result.data.sprints.map((s) => s.id), [3, 2, 1]);
        assert.equal(result.data.sprints[0].completeDate, closed.completeDate);
      });
    }
    await check('Mock data unchanged', async () => assert.equal(JSON.stringify(fakeData.getDashboardData()), mockBefore));
  } finally {
    global.fetch = savedFetch;
    console.warn = savedWarn;
    Object.entries(savedEnv).forEach(([key, value]) => { if (value === undefined) delete process.env[key]; else process.env[key] = value; });
  }
  console.log(`Jira sprint discovery: OK (${passed} local checks; no network/SQL)`);
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
