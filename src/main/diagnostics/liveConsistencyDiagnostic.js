// Offline end-to-end fixtures. No provider, SQL connection, API generation or file export.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const { linkJiraAndGitHub } = require('../services/jiraGithubLinkService');
const calculator = require('../../shared/kpiCalculator');
const historyCalculator = require('../../shared/kpiHistoryCalculator');
const burndown = require('../../shared/burndownCalculator');
const fakeData = require('../../services/fakeDataService');
const { createReportHtml } = require('../services/sprintReportPdfService');
const { sanitizeSprintContext } = require('../services/geminiSprintAnalysisService');

const context = { epicId: 'TEST-E1', sprintIds: ['1'], scope: 'All' };
function issue(id, options = {}) {
  return normalizeIssue({ key: `TEST-${id}`, fields: {
    summary: `Fixture ${id}`, issuetype: { name: options.type || 'Task' },
    status: { name: options.status || 'Done', statusCategory: { key: options.status ? 'indeterminate' : 'done' } },
    priority: { name: 'High' }, parent: { key: options.epic || 'TEST-E1' },
    labels: options.labels ?? ['web'], points: options.points === undefined ? 3 : options.points,
    sprint: (options.sprints ?? ['1']).map((sprintId) => ({ id: sprintId })),
    assignee: { accountId: options.user || 'account-a', displayName: options.user || 'Account A' },
  } }, { storyPoints: 'points', sprint: 'sprint' });
}
function live(tickets, pullRequests = [], commits = [], userMappings = {}) {
  const linked = linkJiraAndGitHub({ projectKey: 'TEST', tickets, pullRequests, commits, userMappings });
  return toDashboardData({
    project: { key: 'TEST', name: 'Offline' },
    epics: ['TEST-E1', 'TEST-E2'].map((key) => ({ key, summary: key })),
    sprints: ['1', '2'].map((id) => ({ id, name: `Sprint ${id}`, state: id === '1' ? 'active' : 'closed', startDate: '2099-01-01', endDate: '2099-01-15' })),
    tickets: linked.tickets,
  }, { repository: {}, pullRequests, commits }, linked);
}
function pr(number, ticket, options = {}) {
  return { number, title: `TEST-${ticket} fixture`, state: 'open', authorLogin: 'login-a', author: 'login-a', reviews: [], ...options };
}

async function run() {
  global.window = global;
  global.localStorage = { getItem: () => null, setItem: () => { throw Error('Storage writes forbidden'); }, removeItem: () => { throw Error('Storage writes forbidden'); } };
  global.fetch = () => { throw Error('Network forbidden'); };
  global.KpiCalculator = calculator;
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  let failures = 0;
  const check = (name, test) => {
    try { test(); console.log(`PASS ${name}`); }
    catch (error) { failures += 1; console.error(`FAIL ${name}: ${error.message}`); }
  };
  try {
    const load = (name) => server.ssrLoadModule(`/services/${name}.js`);
    const { calculateDashboardMetrics } = await load('dashboardMetrics');
    const { buildDashboardKpis } = await load('dashboardKpis');
    const { buildDashboardAlerts } = await load('dashboardAlerts');
    const { buildAlertCenter } = await load('alertCenterService');
    const { buildAnalysisMetrics } = await load('analysisMetrics');
    const { buildTeamMembers, getScopedTickets } = await load('teamMetrics');
    const { buildSprintAiContext } = await load('sprintAiContext');
    const { buildSprintReportModel } = await load('sprintReportService');
    const { buildDashboardKpiVariations, createHistoryRequest, createHistoryContextKey } = await load('dashboardKpiHistory');
    function views(data, selection = context, state = null) {
      const metrics = calculateDashboardMetrics(data, selection);
      const variations = buildDashboardKpiVariations(data, selection, metrics, state);
      const cards = buildDashboardKpis(metrics, variations);
      const analysis = buildAnalysisMetrics(data, selection, state, metrics);
      const report = buildSprintReportModel({ data, context: selection, metrics, cards, alerts: analysis.recommendations });
      const ai = sanitizeSprintContext(buildSprintAiContext(data, selection, analysis));
      return { metrics, variations, cards, analysis, report, ai };
    }

    // Include unassigned-to-sprint issues in the source: they must not leak into a selected sprint.
    const backlog = live([issue(1), issue(2, { sprints: [], status: 'Blocked', type: 'Bug' })]);
    const backlogViews = views(backlog);
    check('Same sprint population across Dashboard, Team, Analysis, PDF and AI', () => {
      assert.equal(backlogViews.metrics.kpis.totalTickets, 1);
      assert.equal(getScopedTickets(backlog, context).length, 1);
      assert.equal(backlogViews.analysis.matrix.items.length, 0);
      assert.equal(backlogViews.report.blockedTickets.length, 0);
      assert.equal(backlogViews.ai.kpis.openBugs, 0);
      assert.equal(buildAlertCenter(backlog, context).alerts.length, 0);
    });

    const scoped = live([
      issue(1), issue(2, { epic: 'TEST-E2' }), issue(3, { sprints: ['2'] }),
      issue(4, { labels: ['mobile'] }), issue(5, { labels: [] }),
    ], [pr(1, 1, { state: 'closed' }), pr(2, 2), pr(3, 3), pr(4, 4), pr(5, 1), pr(6, 5)]);
    check('Live PR alerts: open only, linked to selected Epic/Sprint/Scope', () => {
      for (const [scope, expectedCount] of [['Web', 1], ['Mobile', 1], ['All', 3]]) {
        const selection = { ...context, scope };
        const alerts = buildDashboardAlerts(scoped, calculateDashboardMetrics(scoped, selection), selection, { limit: null });
        const review = alerts.find((alert) => alert.id.startsWith('review-'));
        assert.ok(review, `Missing ${scope} PR alert`);
        assert.equal(review.id, scope === 'Mobile' ? 'review-4' : 'review-5');
        assert.match(review.cause, new RegExp(`^${expectedCount} Pull Request`));
        assert.doesNotMatch(review.cause, /attend.*validation/);
      }
    });
    check('Unlabelled tickets stay Global, without invented Web/Mobile assignment', () => {
      const metrics = calculateDashboardMetrics(scoped, context);
      assert.equal(metrics.platformKpis.All.totalTickets, 3);
      assert.equal(metrics.platformKpis.Web.totalTickets, 1);
      assert.equal(metrics.platformKpis.Mobile.totalTickets, 1);
    });

    const mixed = live([issue(1), issue(2, { points: null, user: 'account-b' })], [], [
      { sha: 'a', message: 'TEST-1 work', authorLogin: 'login-a', author: 'login-a' },
      { sha: 'b', message: 'TEST-2 work', authorLogin: 'login-b', author: 'login-b' },
    ], { 'account-a': 'login-a' });
    const mixedViews = views(mixed);
    check('PDF/AI: partial Story Points never summed as a complete team total', () => {
      assert.equal(mixedViews.ai.teamSummary.completedStoryPoints, null);
      assert.equal(mixedViews.ai.kpis.velocity, null);
      assert.equal(mixedViews.report.progress.deliveredStoryPoints, null);
    });
    check('PDF/AI collective GitHub retains linked activity without personal mappings', () => {
      assert.equal(mixedViews.report.github.commits, 2);
      assert.equal(mixedViews.ai.teamSummary.authoredCommits, 2);
      const members = buildTeamMembers(mixed, context);
      assert.equal(members.find((member) => member.username === 'login-a').authoredCommits, 1);
      assert.equal(members.find((member) => member.username === '').authoredCommits, null);
    });

    const complete = live([issue(1), issue(2, { status: 'To Do' })]);
    const completeViews = views(complete);
    const historyState = {
      contextKey: createHistoryContextKey(createHistoryRequest(complete, context)),
      history: historyCalculator.createHistory(
        { kpis: { velocity: 3, completionRate: 50, reliabilityRate: 75, qualityRate: 100, blockageRate: 0 } },
        { kpis: { velocity: 1, completionRate: 20, reliabilityRate: 60, qualityRate: 90, blockageRate: 0 } },
      ),
    };
    check('Matching snapshot variations remain available', () => {
      assert.equal(views(complete, context, historyState).variations.velocity.delta, 2);
    });
    check('Stale snapshot deltas cannot fabricate trends for current unknown/different values', () => {
      const output = views(mixed, context, historyState);
      assert.equal(output.variations.velocity.available, false);
      assert.equal(output.ai.trends.find((trend) => trend.key === 'completion').available, 'no');
      const changed = views(live([issue(1, { points: 8 })]), context, historyState);
      assert.equal(changed.variations.velocity.available, false);
    });
    check('A snapshot label from another context is never presented as the comparison', () => {
      const wrongContext = {
        ...historyState, contextKey: 'TEST|TEST-E2|1|Global',
        history: { ...historyState.history, previous: { ...historyState.history.previous, capturedAtUtc: '2026-01-01T00:00:00Z' } },
      };
      const output = views(complete, context, wrongContext);
      assert.equal(output.analysis.comparisonLabel, 'Aucune mesure antérieure compatible');
    });
    check('Risk comparisons require historical deadline inputs', () => {
      const metrics = completeViews.metrics;
      const state = { ...historyState, history: historyCalculator.createHistory({ kpis: metrics.kpis }, { kpis: metrics.kpis }) };
      assert.equal(views(complete, context, state).variations.risk.available, false);
    });
    check('Zero Story Points remain real zero, not missing estimates', () => {
      const output = views(live([issue(1, { points: 0 })]));
      assert.equal(output.metrics.kpis.velocity, 0);
      assert.equal(output.metrics.kpis.completionRate, null);
      assert.doesNotMatch(output.cards.find((card) => card.id === 'completion').caption, /Story Points indisponibles/);
    });
    check('Empty Live scope has counts of zero but no artificial blockage percentage', () => {
      const output = views(live([issue(1)]), { ...context, scope: 'Mobile' });
      assert.equal(output.metrics.kpis.ticketsBlocked, 0);
      assert.equal(output.cards.find((card) => card.id === 'blockage').value, null);
      assert.equal(output.cards.find((card) => card.id === 'blockage').status, 'Indisponible');
      assert.equal(output.ai.kpis.blockageRate, null);
      assert.equal(output.analysis.factors.find((factor) => factor.key === 'blockage').score, null);
      assert.equal(output.report.kpis.find((card) => card.id === 'blockage').value, null);
    });
    check('Live empty historical sprint never falls back to Mock summary conventions', () => {
      const output = views(live([]), { ...context, sprintIds: ['2'] });
      assert.equal(output.metrics.kpis.completionRate, null);
      assert.equal(output.analysis.forecast.available, false);
    });
    check('A default selected closed sprint is not an active sprint with a missing deadline', () => {
      const source = live([issue(1)]);
      const closed = { ...source, currentSprint: { ...source.currentSprint, state: 'closed', daysRemaining: null } };
      const output = views(closed);
      assert.equal(output.metrics.isCurrentSprint, false);
      assert.equal(output.analysis.forecast.available, true);
    });
    check('Snapshot payload preserves null, zero and strict sprint scope without SQL', () => {
      const forbidden = () => { throw Error('External service forbidden'); };
      const sandbox = { module: { exports: {} }, require: (name) => {
        if (name === '../../shared/kpiCalculator') return calculator;
        if (name === '../../shared/kpiHistoryCalculator') return historyCalculator;
        if (name === '../../shared/burndownCalculator') return burndown;
        return new Proxy({}, { get: () => forbidden });
      } };
      const source = fs.readFileSync(path.join(__dirname, '../services/snapshotService.js'), 'utf8');
      vm.runInNewContext(`${source}\nmodule.exports = { createKpis };`, sandbox);
      const captureContext = { epicKey: context.epicId, scope: { platform: 'All' } };
      const payload = sandbox.module.exports.createKpis(backlog, backlog.currentSprint, captureContext);
      assert.equal(payload.totalTickets, 1);
      assert.equal(payload.openBugs, 0);
      const partialPayload = sandbox.module.exports.createKpis(mixed, mixed.currentSprint, captureContext);
      assert.equal(partialPayload.velocity, null);
      assert.equal(partialPayload.ticketsBlocked, 0);
      assert.equal(partialPayload.authoredCommitCount, 2);
    });
    check('PDF HTML and sanitized Gemini DTO preserve unavailable values, no NaN', () => {
      assert.equal(mixedViews.ai.kpis.riskScore, null);
      const html = createReportHtml(mixedViews.report);
      assert.match(html, /Indisponible/);
      assert.doesNotMatch(html, /\bNaN\b|\bundefined\b/);
      function finiteTree(value) {
        if (typeof value === 'number') assert.ok(Number.isFinite(value));
        if (value && typeof value === 'object') Object.values(value).forEach(finiteTree);
      }
      finiteTree(mixedViews);
    });
    check('Burndown: null omitted, latest daily measure, minimum history, no invented dates', () => {
      const rows = [
        { capturedAtUtc: '2026-01-01T08:00:00Z', remainingStoryPoints: 8, plannedStoryPoints: 10 },
        { capturedAtUtc: '2026-01-01T12:00:00Z', remainingStoryPoints: 6, plannedStoryPoints: 10 },
        { capturedAtUtc: '2026-01-02T12:00:00Z', remainingStoryPoints: null },
        { capturedAtUtc: '2026-01-03T12:00:00Z', remainingStoryPoints: 0, plannedStoryPoints: 10 },
      ];
      assert.deepEqual(burndown.build(rows).actual.map((point) => point.remaining), [6, 0]);
      assert.equal(burndown.build(rows).ideal.length, 0);
      assert.equal(burndown.build(rows.slice(0, 1)).available, false);
      assert.equal(burndown.forSelection(['1', '2'], rows).available, false);
    });

    // Fingerprint captured before the audit fixes: Mock page data and PDF/AI models.
    const mock = fakeData.getDashboardData();
    const baseline = mock.epics.flatMap((epic) => ['All', 'Web', 'Mobile'].map((scope) => {
      const selection = { epicId: epic.id, sprintIds: [String(mock.currentSprint.id)], scope };
      const output = views(mock, selection);
      return { ...output, report: { ...output.report, generatedAt: null }, members: buildTeamMembers(mock, selection) };
    }));
    const digest = createHash('sha256').update(JSON.stringify(baseline)).digest('hex');
    console.log(`Mock fingerprint: ${digest}`);
    // Baseline includes the localized display names and the calendar ending on 28 August 2026.
    const expectedMock = 'd29a5f1a7256f525ed0c3756971ed26b876ae4ed8674ee4e8d89a09020d5ff6b';
    check('Mock unchanged across all epics and scopes', () => assert.equal(digest, expectedMock));
  } finally {
    await server.close();
  }
  if (failures) process.exitCode = 1;
  else console.log('Live consistency diagnostic: OK (offline, no SQL/network/persistent writes)');
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
