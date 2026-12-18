// Local presentation tests, with a fixed clock. No Electron, network or persistence.
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const fakeData = require('../../services/fakeDataService');
const NOW = Date.parse('2026-10-18T12:00:00Z');
const context = { epicId: 'TEST-E1', sprintIds: ['1'], scope: 'All' };

function fixture(endDate, state = 'active', delivered = 8, remaining = 3) {
  const tickets = [
    ['TEST-1', delivered, 'Done'], ['TEST-2', remaining, 'To Do'],
  ].map(([key, points, status]) => normalizeIssue({ key, fields: {
    summary: key, parent: { key: 'TEST-E1' }, issuetype: { name: 'Story' },
    status: { name: status, statusCategory: { key: status === 'Done' ? 'done' : 'new' } },
    labels: ['mobile'], points, sprint: [{ id: 1 }],
  } }, { storyPoints: 'points', sprint: 'sprint' }));
  return toDashboardData({ project: { key: 'TEST' }, epics: [{ key: 'TEST-E1', summary: 'Fixture' }],
    tickets, sprints: [{ id: 1, name: 'Sprint', state, startDate: '2026-10-01', endDate }],
  });
}

async function run() {
  const originalNow = Date.now;
  Date.now = () => NOW;
  global.window = global;
  global.fetch = () => { throw Error('Network forbidden'); };
  global.localStorage = { getItem: () => null, setItem() { throw Error('Persistence forbidden'); } };
  require('../../shared/kpiCalculator');
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  let passed = 0;
  const check = (label, test) => { test(); passed += 1; console.log(`PASS ${label}`); };
  const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
  try {
    const load = (path) => server.ssrLoadModule(path);
    const { getDeadlinePresentation, presentDeadlineAlerts } = await load('/services/deadlinePresentation.js');
    const { calculateDashboardMetrics } = await load('/services/dashboardMetrics.js');
    const { buildAnalysisMetrics } = await load('/services/analysisMetrics.js');
    const { buildDashboardKpis } = await load('/services/dashboardKpis.js');
    const { buildDashboardAlerts } = await load('/services/dashboardAlerts.js');
    const { buildAlertCenter } = await load('/services/alertCenterService.js');
    const { default: Platform } = await load('/components/analysis/PlatformComparison.jsx');
    const { default: Breakdown } = await load('/components/analysis/RiskBreakdown.jsx');
    const { default: Summary } = await load('/components/analysis/RiskSummary.jsx');
    const { default: Recommendations } = await load('/components/analysis/AnalysisRecommendations.jsx');
    const { default: DashboardAlerts } = await load('/components/dashboard/alerts/DashboardAlerts.jsx');
    const { default: AlertDetails } = await load('/components/dashboard/alerts/AlertDetailsDialog.jsx');
    const service = global.PerformanceKpiService;
    const thresholds = structuredClone(service.getThresholds());
    const cases = [
      ['near', '2026-10-20T12:00:00Z', 'active', 'Échéance proche'],
      ['far', '2026-11-20T12:00:00Z', 'active', 'Échéance à venir'],
      ['overdue active', '2026-10-17T12:00:00Z', 'active', 'Échéance dépassée'],
      ['missing', null, 'active', 'Échéance indisponible'],
      ['undefined', undefined, 'active', 'Échéance indisponible'],
      ['empty', ' ', 'active', 'Échéance indisponible'],
      ['invalid', 'not-a-date', 'active', 'Échéance indisponible'],
      ['impossible calendar day', '2026-02-30', 'active', 'Échéance indisponible'],
      ['closed', '2026-10-17T12:00:00Z', 'closed', 'Sprint clôturé'],
      ['future undated', null, 'future', 'Échéance indisponible'],
    ];
    for (const [label, date, state, expected] of cases) check(label, () => {
      const data = fixture(date, state);
      const metrics = calculateDashboardMetrics(data, context);
      const analysis = buildAnalysisMetrics(data, context, null, metrics);
      const before = structuredClone({ data, metrics, analysis });
      const cards = buildDashboardKpis(metrics);
      const forecast = service.calculateDeliveryForecast(metrics.kpis, {
        isActive: metrics.isCurrentSprint, daysRemaining: metrics.daysRemaining,
      });
      assert.deepEqual(analysis.forecast, forecast);
      assert.equal(getDeadlinePresentation(metrics).label, expected);
      assert.ok(render(Breakdown, { factors: analysis.factors, score: forecast.riskScore, metrics }).includes(expected));
      render(Summary, { analysis, scope: 'All' });
      render(DashboardAlerts, { alerts: analysis.recommendations, metrics });
      render(Recommendations, { recommendations: analysis.recommendations, detailedAvailable: true, metrics });
      assert.deepEqual({ data, metrics, analysis }, before, 'Presentation must never mutate business data');
      assert.deepEqual(buildDashboardKpis(metrics), cards);
      const deadlineAlert = buildAlertCenter(data, context).alerts.find((item) => item.id === 'deadline');
      if (label === 'overdue active' || label === 'near') {
        assert.equal(deadlineAlert.title, expected);
        if (label === 'overdue active') assert.ok(!deadlineAlert.description.includes('restant ·'));
      }
      if (['closed', 'future undated', 'missing', 'invalid'].includes(label)) assert.equal(deadlineAlert, undefined);
      assert.equal(data.sprints[0].state, state);
    });

    for (const [label, delivered, remaining, date, expectedStatus, expectedRisk] of [
      ['stable with low risk', 11, 0, '2026-11-20', 'Stable', 'Stable'],
      ['stable with critical risk', 8, 3, '2026-10-17', 'Stable', 'Critique'],
      ['watch', 6, 5, '2026-11-20', 'À surveiller', null],
      ['unavailable', null, 3, '2026-11-20', 'Indisponible', 'Indisponible'],
    ]) check(`reliability: ${label}`, () => {
      const data = fixture(date, 'active', delivered, remaining);
      const analysis = buildAnalysisMetrics(data, context);
      const mobile = analysis.platforms.find((platform) => platform.label === 'Mobile');
      assert.equal(mobile.status.label, expectedStatus);
      if (expectedRisk) assert.equal(analysis.forecast.value, expectedRisk);
      const html = render(Platform, { platforms: analysis.platforms, activeScope: 'All' });
      assert.ok(html.includes(`Fiabilité : ${expectedStatus}`));
      assert.ok(html.includes('Web') && html.includes('Mobile'));
      const cards = buildDashboardKpis(analysis.metrics);
      assert.equal(cards.find((card) => card.id === 'risk').value, analysis.forecast.value);
    });

    check('shared deadline wording in Dashboard details and Analysis; other alerts preserved', () => {
      // 95% completion: the existing risk alert attributes the signal to the deadline.
      const data = fixture('2026-10-17', 'active', 19, 1);
      const metrics = calculateDashboardMetrics(data, context);
      const alerts = buildDashboardAlerts(data, metrics, context);
      const before = structuredClone(alerts);
      const displayed = presentDeadlineAlerts(alerts, metrics);
      const risk = displayed.find((alert) => alert.id === 'risk');
      assert.ok(risk.cause.includes('L’échéance est dépassée'));
      assert.ok(render(AlertDetails, { alert: risk, onClose() {} }).includes('L’échéance est dépassée'));
      assert.ok(render(Recommendations, { recommendations: alerts, detailedAvailable: true, metrics }).includes('L’échéance est dépassée'));
      assert.deepEqual(alerts, before, 'Original export/AI alerts must remain untouched');
      for (let index = 0; index < alerts.length; index += 1) {
        assert.deepEqual({ ...displayed[index], cause: alerts[index].cause }, alerts[index]);
      }
      const blocked = { id: 'blocked-T1', cause: 'Verified blockage', tone: 'critical' };
      assert.equal(presentDeadlineAlerts([blocked], metrics)[0], blocked);
    });
    check('Mock keeps its simulated timeline and original alert objects', () => {
      const data = fakeData.getDashboardData();
      for (const epic of data.epics) for (const sprint of data.sprints) for (const scope of ['All', 'Web', 'Mobile']) {
        const selection = { epicId: epic.id, sprintIds: [sprint.id], scope };
        const analysis = buildAnalysisMetrics(data, selection);
        const before = structuredClone(analysis);
        assert.equal(getDeadlinePresentation(analysis.metrics), null);
        assert.equal(presentDeadlineAlerts(analysis.recommendations, analysis.metrics), analysis.recommendations);
        render(Breakdown, { factors: analysis.factors, score: analysis.forecast.riskScore, metrics: analysis.metrics });
        render(Platform, { platforms: analysis.platforms, activeScope: scope });
        assert.deepEqual(analysis, before);
      }
    });
    assert.deepEqual(service.getThresholds(), thresholds);
    console.log(`Reliability/deadline presentation: OK (${passed} checks; no network/SQL/Electron)`);
  } finally { await server.close(); Date.now = originalNow; }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
