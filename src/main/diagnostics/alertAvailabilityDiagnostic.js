// Local fixtures and actual React markup only: no external requests or persistence.
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const fakeData = require('../../services/fakeDataService');

const context = { epicId: 'SCRUM-5', sprintIds: ['2'], scope: 'All' };
function ticket(id, points, status = 'Done', type = 'Story') {
  return normalizeIssue({ key: `SCRUM-${id}`, fields: {
    summary: `Fixture ${id}`, issuetype: { name: type }, parent: { key: 'SCRUM-5' },
    status: { name: status, statusCategory: { key: status === 'Done' ? 'done' : 'indeterminate' } },
    priority: { name: 'High' }, labels: ['web'], points, sprint: [{ id: 2 }],
  } }, { storyPoints: 'points', sprint: 'sprint' });
}
function live(tickets, endDate = '2099-12-31') {
  return toDashboardData({
    project: { key: 'SCRUM' },
    epics: [{ key: 'SCRUM-5', summary: 'Fixture epic' }, { key: 'SCRUM-7', summary: 'Empty epic' }],
    sprints: [{ id: 2, name: 'Fixture sprint', state: 'active', startDate: '2099-12-01', endDate }],
    tickets,
  });
}

async function run() {
  global.window = global;
  global.localStorage = { getItem: () => null, setItem() { throw Error('Persistence forbidden'); } };
  global.fetch = () => { throw Error('Network forbidden'); };
  require('../../shared/kpiCalculator');
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  let passed = 0;
  const check = (label, test) => { test(); passed += 1; console.log(`PASS ${label}`); };
  try {
    const { calculateDashboardMetrics } = await server.ssrLoadModule('/services/dashboardMetrics.js');
    const { buildDashboardAlerts, canEvaluateDashboardContext } = await server.ssrLoadModule('/services/dashboardAlerts.js');
    const { buildAnalysisMetrics } = await server.ssrLoadModule('/services/analysisMetrics.js');
    const { default: DashboardAlerts } = await server.ssrLoadModule('/components/dashboard/alerts/DashboardAlerts.jsx');
    const { default: AnalysisRecommendations } = await server.ssrLoadModule('/components/analysis/AnalysisRecommendations.jsx');
    const neutral = 'Données insuffisantes pour évaluer ce contexte';
    const positiveDashboard = 'Les indicateurs du périmètre sélectionné ne nécessitent aucune action immédiate.';
    const positiveAnalysis = 'Les indicateurs restent dans les seuils attendus.';
    function view(data, selection = context) {
      const metrics = calculateDashboardMetrics(data, selection);
      const alerts = buildDashboardAlerts(data, metrics, selection);
      const analysis = buildAnalysisMetrics(data, selection, null, metrics);
      const evaluationAvailable = canEvaluateDashboardContext(metrics);
      const dashboardProps = { alerts, evaluationAvailable };
      const analysisProps = { recommendations: analysis.recommendations, detailedAvailable: analysis.matrix.available, evaluationAvailable, onOpenAlert() {} };
      return {
        metrics, alerts, analysis, evaluationAvailable, dashboardProps, analysisProps,
        dashboardHtml: renderToStaticMarkup(React.createElement(DashboardAlerts, dashboardProps)),
        analysisHtml: renderToStaticMarkup(React.createElement(AnalysisRecommendations, analysisProps)),
      };
    }
    function expectNeutral(result) {
      assert.equal(result.evaluationAvailable, false);
      assert.equal(result.alerts.length, 0);
      for (const html of [result.dashboardHtml, result.analysisHtml]) {
        assert.ok(html.includes(neutral));
        assert.ok(!html.includes(positiveDashboard));
        assert.ok(!html.includes(positiveAnalysis));
        assert.doesNotMatch(html, /\bNaN\b|\bundefined\b/);
      }
    }
    function expectAlerts(result) {
      assert.ok(result.alerts.length > 0);
      assert.deepEqual(result.alerts, result.analysis.recommendations);
      assert.ok(result.dashboardHtml.includes('Priorités du sprint'));
      assert.ok(result.analysisHtml.includes('aria-label="Consulter les éléments concernés'));
      assert.ok(!result.dashboardHtml.includes(neutral));
      assert.ok(!result.analysisHtml.includes(neutral));
      assert.ok(!result.dashboardHtml.includes(positiveDashboard));
      assert.ok(!result.analysisHtml.includes(positiveAnalysis));
    }
    check('empty context: neutral on Dashboard and Analysis', () => expectNeutral(view(live([]))));
    check('SCRUM-7: other epic has data but selected context remains unavailable', () => {
      const result = view(live([ticket(8, 5), ticket(9, 8)]), { ...context, epicId: 'SCRUM-7' });
      assert.equal(result.metrics.kpis.totalTickets, 0);
      assert.equal(result.analysis.forecast.available, false);
      expectNeutral(result);
    });
    check('all Story Points absent: neutral, no fabricated alert', () => expectNeutral(view(live([ticket(8, null)]))));
    check('partial Story Points: no partial total or positive message', () => {
      const result = view(live([ticket(8, 5), ticket(9, null)]));
      assert.equal(result.metrics.kpis.plannedStoryPoints, null);
      assert.equal(result.analysis.values.quality, 100);
      expectNeutral(result);
    });
    check('active sprint without end date: risk unavailable, neutral message', () => expectNeutral(view(live([ticket(8, 5)], null))));
    check('valid context without alerts: both original positive messages preserved', () => {
      const result = view(live([ticket(8, 5)]));
      assert.equal(result.evaluationAvailable, true);
      assert.equal(result.alerts.length, 0);
      assert.ok(result.dashboardHtml.includes(positiveDashboard));
      assert.ok(result.analysisHtml.includes(positiveAnalysis));
      assert.equal(result.analysis.forecast.value, 'Stable');
      assert.equal(result.metrics.kpis.openBugs, 0);
      assert.equal(result.metrics.kpis.ticketsBlocked, 0);
    });
    check('valid zero delivered points: evaluable, risk alerts retained', () => {
      const result = view(live([ticket(8, 5, 'In Progress')]));
      assert.equal(result.metrics.kpis.velocity, 0);
      assert.equal(result.metrics.kpis.completionRate, 0);
      assert.equal(result.evaluationAvailable, true);
      assert.equal(result.analysis.forecast.value, 'À surveiller');
      expectAlerts(result);
    });
    check('valid critical risk: original alert and classification retained', () => {
      const result = view(live([ticket(8, 5, 'Blocked')]));
      assert.equal(result.evaluationAvailable, true);
      assert.equal(result.analysis.forecast.value, 'Critique');
      assert.ok(result.alerts.some((alert) => alert.tone === 'critical'));
      expectAlerts(result);
    });
    check('zero planned points: zero preserved but completion unavailable', () => {
      const result = view(live([ticket(8, 0)]));
      assert.equal(result.metrics.kpis.plannedStoryPoints, 0);
      expectNeutral(result);
    });
    check('missing points do not hide a reliable blocked-ticket alert', () => {
      const result = view(live([ticket(8, null, 'Blocked')]));
      assert.equal(result.evaluationAvailable, false);
      assert.ok(result.alerts.some((alert) => alert.id.startsWith('blocked-')));
      expectAlerts(result);
    });
    check('unknown severity does not hide an open-bug alert', () => {
      const result = view(live([ticket(8, 5, 'Done', 'Bug'), ticket(9, 3, 'In Progress', 'Bug')]));
      assert.equal(result.metrics.kpis.criticalBugs, null);
      assert.equal(result.evaluationAvailable, false);
      assert.ok(result.alerts.some((alert) => alert.id.startsWith('quality-')));
      expectAlerts(result);
    });
    check('unavailable, undefined and non-finite essentials never count as available', () => {
      const result = view(live([ticket(8, 5)]));
      for (const key of ['velocity', 'completionRate', 'ticketsBlocked', 'openBugs', 'criticalBugs']) {
        for (const value of [null, undefined, '', NaN, Infinity]) {
          assert.equal(canEvaluateDashboardContext({ ...result.metrics, kpis: { ...result.metrics.kpis, [key]: value } }), false);
        }
      }
      assert.equal(canEvaluateDashboardContext(null), false);
      assert.equal(PerformanceKpiService.classifyCompletion(null).key, 'unavailable');
      assert.equal(PerformanceKpiService.classifyQuality(null).key, 'unavailable');
      assert.equal(PerformanceKpiService.classifyHealthScore(null).key, 'unavailable');
    });
    check('missing evaluation prop defaults to neutral, never reassurance', () => {
      assert.ok(renderToStaticMarkup(React.createElement(DashboardAlerts, { alerts: [] })).includes(neutral));
      assert.ok(renderToStaticMarkup(React.createElement(AnalysisRecommendations, { recommendations: [], detailedAvailable: true })).includes(neutral));
    });
    check('Mock: original messages and markup preserved across epics, sprints and scopes', () => {
      const mock = fakeData.getDashboardData();
      const before = JSON.stringify(mock);
      for (const epic of mock.epics) for (const sprint of mock.sprints) for (const scope of ['All', 'Web', 'Mobile']) {
        const result = view(mock, { epicId: epic.id, sprintIds: [String(sprint.id)], scope });
        // With evaluationAvailable=true these unchanged branches reproduce the former rendering.
        assert.equal(result.dashboardHtml, renderToStaticMarkup(React.createElement(DashboardAlerts, { ...result.dashboardProps, evaluationAvailable: true })));
        assert.equal(result.analysisHtml, renderToStaticMarkup(React.createElement(AnalysisRecommendations, { ...result.analysisProps, evaluationAvailable: true })));
      }
      assert.equal(JSON.stringify(mock), before);
    });
    console.log(`Alert availability: OK (${passed} checks; React SSR; no external API/SQL)`);
  } finally {
    await server.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
