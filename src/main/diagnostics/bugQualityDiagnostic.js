// Offline fixtures only: no providers, network calls, database or persistent storage.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const calculator = require('../../shared/kpiCalculator');
const fakeDataService = require('../../services/fakeDataService');
const { createReportHtml } = require('../services/sprintReportPdfService');
const { sanitizeSprintContext } = require('../services/geminiSprintAnalysisService');

const context = Object.freeze({ epicId: 'TEST-E1', sprintIds: ['1'], scope: 'All' });

function issue(number, type = 'Bug', priority = 'Highest', done = false) {
  return normalizeIssue({ key: `TEST-${number}`, fields: {
    summary: `Fixture ${number}`, issuetype: { name: type },
    priority: priority ? { name: priority } : undefined,
    status: { name: done ? 'Livré' : 'En revue', statusCategory: { key: done ? 'done' : 'indeterminate' } },
    parent: { key: context.epicId }, labels: ['web'],
    assignee: { accountId: 'fixture-account', displayName: 'Fixture member' },
    points: 3, sprint: [{ id: '1', name: 'Sprint fixture', state: 'active' }],
  } }, { storyPoints: 'points', sprint: 'sprint' });
}

function liveData(tickets) {
  return toDashboardData({
    project: { key: 'TEST', name: 'Offline fixture' },
    epics: [{ key: context.epicId, summary: 'Fixture epic', status: 'In Progress' }],
    sprints: [{ id: '1', name: 'Sprint fixture', state: 'active', startDate: '2099-12-01', endDate: '2099-12-31' }],
    tickets,
  }, { repository: {}, pullRequests: [] }, { metadata: { githubUsers: [] } });
}

async function run() {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  global.window = global;
  global.localStorage = Object.freeze({
    getItem: () => null,
    setItem: () => { throw new Error('Persistent writes forbidden'); },
    removeItem: () => { throw new Error('Persistent writes forbidden'); },
  });
  global.fetch = () => { throw new Error('Network calls forbidden'); };
  global.KpiCalculator = calculator;
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const load = (name) => server.ssrLoadModule(`/services/${name}.js`);
    const { calculateDashboardMetrics } = await load('dashboardMetrics');
    const { buildDashboardKpis } = await load('dashboardKpis');
    const { buildAnalysisMetrics, buildAnalysisAlertDetail } = await load('analysisMetrics');
    const { buildAlertCenter } = await load('alertCenterService');
    const { buildSprintAiContext } = await load('sprintAiContext');
    const { buildSprintReportModel } = await load('sprintReportService');
    const { default: RiskSummary } = await server.ssrLoadModule('/components/analysis/RiskSummary.jsx');
    const { default: Details } = await server.ssrLoadModule('/components/analysis/AnalysisDetailsDialog.jsx');
    const { default: KpiGrid } = await server.ssrLoadModule('/components/dashboard/KpiGrid.jsx');
    const service = global.PerformanceKpiService;
    const data = liveData([issue(1), issue(2, 'Bug', null), issue(3, 'Bug', 'Critical', true), issue(4, 'Task', 'Medium', true)]);
    assert.equal(data.bugs.length, 3);
    assert.equal(data.bugs[0].priority, 'Highest');
    assert.equal(data.bugs[1].priority, null);
    for (const bug of data.bugs) {
      for (const field of ['severity', 'impact', 'environment', 'linkedTicket', 'targetDays', 'recommendation']) {
        assert.equal(bug[field], null, `${field} must not be fabricated`);
      }
    }
    assert.equal(data.bugs[0].jiraStatus, 'En revue');
    assert.equal(data.bugs[2].jiraStatus, 'Livré');
    assert.equal(data.bugs[2].status, 'Closed');

    const metrics = calculateDashboardMetrics(data, context);
    assert.equal(metrics.kpis.openBugs, 2);
    assert.equal(metrics.kpis.fixedBugs, 1);
    assert.equal(metrics.kpis.criticalBugs, null);
    assert.equal(metrics.platformKpis.Web.criticalBugs, null);
    const cards = buildDashboardKpis(metrics);
    const quality = cards.find((card) => card.id === 'quality');
    assert.equal(quality.value, 50, '100 - (2 open bugs / 4 tickets * 100)');
    assert.equal(quality.label, 'Qualité — bugs ouverts');
    assert.match(quality.details.explanation, /ne mesure ni la qualité du code/);
    assert.equal(cards.find((card) => card.id === 'reliability').value, 65, 'Valid reliability formula unchanged');
    assert.equal(cards.find((card) => card.id === 'risk').value, 'Indisponible');
    const analysis = buildAnalysisMetrics(data, context, null, metrics);
    assert.equal(analysis.values.criticalBugs, null);
    assert.equal(analysis.forecast.riskScore, null);
    assert.equal(analysis.health.score, null);
    assert.equal(analysis.factors.find((factor) => factor.key === 'quality').score, null);
    assert.equal(analysis.recommendations.some((alert) => alert.id === 'risk'), false);
    const alerts = buildAlertCenter(data, context).alerts;
    assert.equal(alerts.some((alert) => alert.kind === 'criticalBug'), false);
    assert.ok(alerts.some((alert) => alert.kind === 'quality'));
    const qualityAlert = analysis.recommendations.find((alert) => alert.id.startsWith('quality-'));
    assert.equal(qualityAlert.deadline, 'Échéance indisponible');
    assert.equal(qualityAlert.toneLabel, 'Indice bugs ouverts : Critique');
    assert.match(qualityAlert.impact, /Impact métier indisponible/);
    const detail = buildAnalysisAlertDetail(qualityAlert, data, metrics, context);
    assert.equal(detail.items.length, 2, 'No fictitious self-linked ticket duplication');
    assert.ok(detail.items.every((item) => item.tone === 'info' && item.linkedTicket === null));
    const detailHtml = renderToStaticMarkup(React.createElement(Details, { detail, contextLabel: 'Fixture', onClose() {} }));
    assert.match(detailHtml, /Priorité Jira : Highest/);
    assert.match(detailHtml, /Sévérité : Indisponible/);
    assert.match(detailHtml, /Impact métier : Indisponible/);
    assert.match(detailHtml, /Ticket lié : Indisponible/);
    const summaryHtml = renderToStaticMarkup(React.createElement(RiskSummary, { analysis, scope: 'All' }));
    assert.match(summaryHtml, /Sévérité des bugs indisponible/);
    assert.match(summaryHtml, /Bugs critiques<\/small><strong[^>]*>—<\/strong>/);

    const ai = sanitizeSprintContext(buildSprintAiContext(data, context, analysis));
    assert.equal(ai.kpis.qualityRate, 50);
    assert.equal(ai.kpis.criticalBugs, null);
    assert.equal(ai.kpis.riskScore, null);
    assert.equal(ai.importantBugs.find((bug) => bug.key === 'TEST-1').priority, 'Highest');
    assert.ok(ai.importantBugs.every((bug) => bug.severity === null && bug.linkedTicket === null && bug.status === 'En revue'));
    assert.equal(ai.importantBugs.find((bug) => bug.key === 'TEST-2').priority, null);
    const report = buildSprintReportModel({ data, context, metrics, cards, alerts: analysis.recommendations });
    assert.equal(report.bugs.critical, null);
    assert.ok(report.bugs.items.every((bug) => bug.severity === null && bug.status === 'En revue'));
    const pdfHtml = createReportHtml(report);
    assert.match(pdfHtml, /Priorité Jira \/ Sévérité/);
    assert.match(pdfHtml, /Priorité : Highest<br>Sévérité : Indisponible/);
    assert.match(pdfHtml, /Critiques<\/span><strong>Indisponible<\/strong>/);
    assert.doesNotMatch(pdfHtml + detailHtml + summaryHtml, /NaN|undefined/);

    for (const tickets of [[issue(1, 'Task', 'Medium', true)], [issue(1, 'Bug', 'Critical', true)]]) {
      const zeroData = liveData(tickets);
      const zeroMetrics = calculateDashboardMetrics(zeroData, context);
      assert.equal(zeroMetrics.kpis.openBugs, 0);
      assert.equal(zeroMetrics.kpis.criticalBugs, 0);
      assert.equal(buildDashboardKpis(zeroMetrics).find((card) => card.id === 'quality').value, 100);
      assert.equal(buildAnalysisMetrics(zeroData, context, null, zeroMetrics).forecast.available, true);
    }
    const criticalPriority = liveData([issue(1, 'Bug', 'Critical')]);
    assert.equal(calculateDashboardMetrics(criticalPriority, context).kpis.criticalBugs, null, 'A Critical priority is not a Critical severity');
    assert.equal(buildAlertCenter(criticalPriority, context).alerts.some((alert) => alert.kind === 'criticalBug'), false);

    const emptyData = liveData([]);
    const emptyMetrics = calculateDashboardMetrics(emptyData, context);
    const emptyCards = buildDashboardKpis(emptyMetrics);
    const emptyQuality = emptyCards.find((card) => card.id === 'quality');
    assert.equal(emptyQuality.value, null);
    assert.equal(emptyQuality.status, 'Indisponible');
    assert.equal(emptyQuality.gauge, null);
    const emptyAnalysis = buildAnalysisMetrics(emptyData, context, null, emptyMetrics);
    assert.equal(emptyAnalysis.values.quality, null);
    assert.equal(emptyAnalysis.recommendations.some((alert) => alert.id.startsWith('quality-')), false);
    assert.equal(sanitizeSprintContext(buildSprintAiContext(emptyData, context, emptyAnalysis)).kpis.qualityRate, null);
    assert.equal(buildSprintReportModel({ data: emptyData, context, metrics: emptyMetrics, cards: emptyCards, alerts: [] }).kpis.find((card) => card.id === 'quality').value, null);
    assert.equal(analysis.platforms.find((platform) => platform.label === 'Mobile').quality, null, 'No 100% quality for an empty platform');
    assert.equal(calculator.calculateQuality(0, 0), 100, 'Legacy Mock empty-ratio convention unchanged');
    const partialSeverity = [{ ...data.bugs[0], severity: 'Critical' }, data.bugs[1]];
    assert.equal(calculator.calculateSprint(data.currentSprint, data.tickets, partialSeverity).criticalBugs, null, 'Known critical bugs cannot be treated as a complete count');
    assert.equal(calculator.calculateSprint(data.currentSprint, data.tickets, [partialSeverity[0]]).criticalBugs, 1);
    assert.equal(service.aggregateMetrics([metrics.kpis, { ...metrics.kpis, criticalBugs: 0 }]).criticalBugs, null);

    // Compare Mock KPI fields with the committed formulas across all sprints/scopes.
    const baseline = { module: { exports: {} }, exports: {} };
    vm.runInNewContext(execFileSync('git', ['show', 'HEAD:src/shared/kpiCalculator.js'], { encoding: 'utf8' }), baseline);
    const oldPerformance = { window: { KpiCalculator: baseline.module.exports } };
    vm.runInNewContext(execFileSync('git', ['show', 'HEAD:src/services/performanceKpiService.js'], { encoding: 'utf8' }), oldPerformance);
    const mock = fakeDataService.getDashboardData();
    const mockBefore = JSON.stringify(mock);
    for (const sprint of mock.sprints) {
      for (const scope of ['All', 'Web', 'Mobile']) {
        const options = { epicId: 'EPIC-TASK', emptyCompletionAsZero: true };
        const oldMetric = baseline.module.exports.calculateSprint(sprint, mock.tickets, mock.bugs, scope, options);
        const metric = calculator.calculateSprint(sprint, mock.tickets, mock.bugs, scope, options);
        for (const key of ['velocity', 'completionRate', 'openBugs', 'fixedBugs', 'criticalBugs', 'totalTickets']) {
          assert.equal(metric[key], oldMetric[key], `Mock ${sprint.id}/${scope}/${key}`);
        }
        assert.equal(service.calculateQuality(metric.openBugs, metric.totalTickets), baseline.module.exports.calculateQuality(oldMetric.openBugs, oldMetric.totalTickets));
        assert.equal(service.calculateHealth(metric).score, oldPerformance.window.PerformanceKpiService.calculateHealth(oldMetric).score);
        const forecastOptions = { isActive: true, daysRemaining: 5 };
        assert.equal(service.calculateDeliveryForecast(metric, forecastOptions).riskScore, oldPerformance.window.PerformanceKpiService.calculateDeliveryForecast(oldMetric, forecastOptions).riskScore);
      }
    }
    const mockContext = { epicId: 'EPIC-TASK', sprintIds: [String(mock.currentSprint.id)], scope: 'All' };
    const mockMetrics = calculateDashboardMetrics(mock, mockContext);
    const mockCards = buildDashboardKpis(mockMetrics);
    assert.equal(mockCards.find((card) => card.id === 'quality').label, 'Qualité du sprint');
    const oldCardsModule = { module: { exports: {} }, PerformanceKpiService: service };
    vm.runInNewContext(execFileSync('git', ['show', 'HEAD:src/renderer/services/dashboardKpis.js'], { encoding: 'utf8' })
      .replace('export { buildDashboardKpis };', 'module.exports = { buildDashboardKpis };'), oldCardsModule);
    const oldCards = oldCardsModule.module.exports.buildDashboardKpis(mockMetrics);
    assert.equal(renderToStaticMarkup(React.createElement(KpiGrid, { cards: mockCards })), renderToStaticMarkup(React.createElement(KpiGrid, { cards: oldCards })), 'Mock KPI rendered markup unchanged');
    assert.equal(JSON.stringify(mock), mockBefore);
    console.log('Bug/Quality diagnostic: OK (Live fixtures, Mock, React SSR, PDF HTML, Gemini DTO; no external calls or writes)');
  } finally {
    await server.close();
  }
}

run().catch((error) => {
  console.error('Bug/Quality diagnostic: FAILED');
  console.error(error.stack);
  process.exitCode = 1;
});
