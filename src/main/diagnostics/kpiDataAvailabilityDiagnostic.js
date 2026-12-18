const assert = require('assert/strict');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const kpiCalculator = require('../../shared/kpiCalculator');
const fakeDataService = require('../../services/fakeDataService');
const kpiHistoryCalculator = require('../../shared/kpiHistoryCalculator');
const { createReportHtml } = require('../services/sprintReportPdfService');
const { sanitizeSprintContext } = require('../services/geminiSprintAnalysisService');

const thresholds = Object.freeze({
  completion: Object.freeze({ riskBelow: 75, targetAt: 85 }),
  blockage: Object.freeze({ criticalAbove: 8 }),
  load: Object.freeze({ overloadedAbove: 100, highAt: 90, balancedAt: 60 }),
  health: Object.freeze({ stableAt: 85, moderateAt: 70 }),
  reliability: Object.freeze({ stableAt: 85, criticalBelow: 70 }),
  quality: Object.freeze({ targetAt: 95, riskBelow: 85 }),
});

function issue(key, storyPoints, status = 'Done', assignee = 'alice') {
  return Object.freeze({
    key,
    summary: key,
    status,
    rawStatus: status,
    assignee,
    assigneeId: `${assignee}-id`,
    reporter: null,
    storyPoints,
    priority: 'Medium',
    scope: 'web',
    type: 'Task',
    isEpic: false,
    epic: 'EPIC-1',
    sprint: 'Sprint 1',
    sprintIds: Object.freeze(['1']),
    sprints: Object.freeze([]),
    labels: Object.freeze(['web']),
    createdAt: null,
    updatedAt: null,
    resolvedAt: null,
    description: '',
    github: Object.freeze({}),
  });
}

function liveData(tickets, endDate = '2099-12-31') {
  return toDashboardData({
    project: Object.freeze({ key: 'TEST', name: 'Test' }),
    epics: Object.freeze([Object.freeze({
      key: 'EPIC-1', summary: 'Epic', rawStatus: 'En cours', status: 'In Progress',
      description: '', assignee: 'alice',
    })]),
    sprints: Object.freeze([Object.freeze({
      id: '1', name: 'Sprint 1', state: 'active', startDate: '2099-12-01', endDate,
    })]),
    tickets: Object.freeze(tickets),
  }, Object.freeze({ repository: Object.freeze({ fullName: 'test/repository' }), pullRequests: Object.freeze([]) }), Object.freeze({
    metadata: Object.freeze({ githubUsers: Object.freeze(['alice']) }),
  }));
}

function metricFor(tickets, options = {}) {
  return kpiCalculator.calculateSprint(
    { id: '1' },
    tickets.map((ticket) => ({ ...ticket, points: ticket.storyPoints, sprintIds: ['1'], platform: 'Web' })),
    [],
    'All',
    options,
  );
}

async function loadRendererServices() {
  global.window = global;
  global.localStorage = Object.freeze({ getItem: () => null, setItem: () => {}, removeItem: () => {} });
  global.window.KpiCalculator = kpiCalculator;
  global.window.KpiThresholdService = Object.freeze({ getThresholds: () => thresholds });
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  try {
    const [dashboardMetrics, dashboardKpis, analysisMetrics, teamMetrics, aiContext, report] = await Promise.all([
      server.ssrLoadModule('/services/dashboardMetrics.js'),
      server.ssrLoadModule('/services/dashboardKpis.js'),
      server.ssrLoadModule('/services/analysisMetrics.js'),
      server.ssrLoadModule('/services/teamMetrics.js'),
      server.ssrLoadModule('/services/sprintAiContext.js'),
      server.ssrLoadModule('/services/sprintReportService.js'),
    ]);
    return { server, dashboardMetrics, dashboardKpis, analysisMetrics, teamMetrics, aiContext, report };
  } catch (error) {
    await server.close();
    throw error;
  }
}

async function run() {
  const fieldIds = { storyPoints: 'customfield_10016' };
  const normalizedMissing = normalizeIssue({ key: 'TEST-1', fields: {} }, fieldIds);
  const normalizedZero = normalizeIssue({ key: 'TEST-2', fields: { customfield_10016: 0 } }, fieldIds);
  assert.equal(normalizedMissing.storyPoints, null, 'Un champ Jira absent doit rester null.');
  assert.equal(normalizedZero.storyPoints, 0, 'Un vrai zéro Jira doit être conservé.');

  const complete = metricFor([issue('TEST-1', 5), issue('TEST-2', 3, 'To Do')]);
  assert.deepEqual(
    [complete.plannedStoryPoints, complete.deliveredStoryPoints, complete.completionRate, complete.velocity],
    [8, 5, 63, 5],
  );

  const zero = metricFor([issue('TEST-1', 0)]);
  assert.equal(zero.plannedStoryPoints, 0);
  assert.equal(zero.deliveredStoryPoints, 0);
  assert.equal(zero.velocity, 0);
  assert.equal(zero.completionRate, null, 'Une division 0/0 ne doit pas produire un pourcentage artificiel.');

  const missing = metricFor([issue('TEST-1', null)]);
  assert.equal(missing.storyPointsStatus, 'unavailable');
  assert.equal(missing.velocity, null);
  assert.equal(missing.completionRate, null);

  const partial = metricFor([issue('TEST-1', 5), issue('TEST-2', null, 'To Do')]);
  assert.equal(partial.storyPointsStatus, 'partial');
  assert.equal(partial.ticketsWithStoryPoints, 1);
  assert.equal(partial.ticketsMissingStoryPoints, 1);
  assert.equal(partial.plannedStoryPoints, null);
  assert.equal(partial.deliveredStoryPoints, null);
  assert.equal(kpiCalculator.calculateDeliveryReliability(partial), null);
  const history = kpiHistoryCalculator.createHistory(
    { kpis: partial },
    { kpis: complete },
  );
  assert.equal(history.deltas.velocity, null);
  assert.equal(history.deltas.completionRate, null);

  const withoutEndDate = liveData([issue('TEST-1', 5)], null);
  assert.equal(withoutEndDate.currentSprint.daysRemaining, null);
  assert.equal(withoutEndDate.currentSprint.previousVelocity, null);

  const renderer = await loadRendererServices();
  try {
    const context = Object.freeze({ epicId: 'EPIC-1', sprintIds: Object.freeze(['1']), scope: 'All' });
    const partialLive = liveData([issue('TEST-1', 5), issue('TEST-2', null, 'To Do')]);
    const metrics = renderer.dashboardMetrics.calculateDashboardMetrics(partialLive, context);
    assert.equal(metrics.kpis.velocity, null);
    assert.equal(metrics.kpis.completionRate, null);
    assert.equal(metrics.kpis.ticketsBlocked, 0, 'Les vrais zéros indépendants doivent être conservés.');

    const cards = renderer.dashboardKpis.buildDashboardKpis(metrics, {});
    assert.equal(cards.find((card) => card.id === 'velocity').value, null);
    assert.equal(cards.find((card) => card.id === 'completion').status, 'Indisponible');
    assert.equal(cards.find((card) => card.id === 'reliability').value, null);
    assert.equal(cards.find((card) => card.id === 'risk').value, 'Indisponible');
    assert.equal(cards.find((card) => card.id === 'blockage').value, 0);

    const datedFullMetrics = renderer.dashboardMetrics.calculateDashboardMetrics(
      liveData([issue('TEST-1', 5), issue('TEST-2', 3, 'To Do')]),
      context,
    );
    assert.equal(datedFullMetrics.kpis.velocity, 5);
    assert.equal(datedFullMetrics.kpis.completionRate, 63);
    assert.equal(global.PerformanceKpiService.calculateDeliveryForecast(datedFullMetrics.kpis, {
      isActive: true,
      daysRemaining: datedFullMetrics.daysRemaining,
    }).available, true);

    const undatedFullMetrics = renderer.dashboardMetrics.calculateDashboardMetrics(withoutEndDate, context);
    assert.equal(undatedFullMetrics.kpis.velocity, 5);
    assert.equal(undatedFullMetrics.kpis.completionRate, 100);
    assert.equal(global.PerformanceKpiService.calculateDeliveryForecast(undatedFullMetrics.kpis, {
      isActive: true,
      daysRemaining: undatedFullMetrics.daysRemaining,
    }).available, false, 'Une date de fin absente doit rendre le risque indisponible, pas urgent.');

    const analysis = renderer.analysisMetrics.buildAnalysisMetrics(partialLive, context, null, metrics);
    assert.equal(analysis.values.completion, null);
    assert.equal(analysis.values.reliability, null);
    assert.equal(analysis.forecast.available, false);
    assert.equal(analysis.recommendations.some((alert) => ['completion', 'reliability', 'risk'].includes(alert.id)), false);

    const members = renderer.teamMetrics.buildTeamMembers(partialLive, context);
    assert.equal(members.length, 1);
    assert.equal(members[0].assignedStoryPoints, null);
    assert.equal(members[0].completedStoryPoints, null);
    assert.equal(members[0].unit, 'tickets');

    const aiPayload = renderer.aiContext.buildSprintAiContext(partialLive, context, analysis);
    assert.equal(aiPayload.kpis.velocity, null);
    assert.equal(aiPayload.kpis.completionRate, null);
    assert.equal(aiPayload.kpis.reliabilityRate, null);
    assert.equal(aiPayload.kpis.riskScore, null);
    const sanitizedAiPayload = sanitizeSprintContext(aiPayload);
    assert.equal(sanitizedAiPayload.kpis.velocity, null);
    assert.equal(sanitizedAiPayload.kpis.completionRate, null);
    assert.equal(sanitizedAiPayload.kpis.reliabilityRate, null);
    assert.equal(sanitizedAiPayload.kpis.riskScore, null);

    const report = renderer.report.buildSprintReportModel({
      data: partialLive,
      context,
      metrics,
      cards,
      alerts: analysis.recommendations,
    });
    assert.equal(report.progress.plannedStoryPoints, null);
    assert.equal(report.progress.deliveredStoryPoints, null);
    assert.equal(report.kpis.find((kpi) => kpi.id === 'velocity').value, null);
    const reportHtml = createReportHtml(report);
    assert.match(reportHtml, /Indisponible/);
    assert.doesNotMatch(reportHtml, />NaN</);

    const mock = fakeDataService.getDashboardData();
    const mockMetric = kpiCalculator.calculateSprint(mock.currentSprint, mock.tickets, mock.bugs, 'All', {
      epicId: 'EPIC-TASK', strictEpic: false, emptyCompletionAsZero: true,
    });
    assert.deepEqual(
      [mockMetric.plannedStoryPoints, mockMetric.deliveredStoryPoints, mockMetric.completionRate, mockMetric.velocity],
      [44, 31, 70, 31],
      'Les KPI Mock existants doivent rester inchangés.',
    );
  } finally {
    await renderer.server.close();
  }

  console.log('KPI data availability diagnostic: OK');
}

run().catch((error) => {
  console.error('KPI data availability diagnostic: FAILED');
  console.error(error?.stack || error?.message || error);
  process.exitCode = 1;
});
