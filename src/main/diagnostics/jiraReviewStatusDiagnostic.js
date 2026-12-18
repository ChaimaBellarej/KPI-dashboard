// Offline normalization, KPI and React-rendering checks. No API or persistence.
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { normalizeStatus, normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');

function status(name, category = 'indeterminate') {
  return { name, statusCategory: { key: category } };
}
function issue(id, name, category = 'indeterminate', points = 3, type = 'Story') {
  return normalizeIssue({ key: `TEST-${id}`, fields: {
    summary: `Fixture ${id}`, issuetype: { name: type }, status: status(name, category),
    parent: { key: 'TEST-E1' }, points, sprint: [{ id: 1 }], labels: ['web'],
    assignee: { accountId: 'fixture-account', displayName: 'Fixture member' },
  } }, { storyPoints: 'points', sprint: 'sprint' });
}
function dashboard(tickets) {
  return toDashboardData({
    project: { key: 'TEST' }, epics: [{ key: 'TEST-E1', summary: 'Fixture epic' }],
    sprints: [{ id: 1, name: 'Fixture sprint', state: 'active', startDate: '2099-12-01', endDate: '2099-12-31' }],
    tickets,
  });
}

async function run() {
  let passed = 0;
  const check = (label, test) => { test(); passed += 1; console.log(`PASS ${label}`); };
  check('French and English review variants use the existing Testing bucket', () => {
    for (const name of ['Revue en cours', 'En revue', 'Revue', 'Revue de code', 'En attente de revue', '  REVUE EN COURS  ', 'Revue\u00a0en cours', 'In Review', 'Code Review', 'Peer Review', 'Review']) {
      assert.equal(normalizeStatus(status(name)), 'Testing', name);
      assert.notEqual(normalizeStatus(status(name)), 'Done', name);
    }
  });
  check('other statuses retain their existing mapping', () => {
    for (const [name, category, expected] of [
      ['In Progress', 'indeterminate', 'In Progress'], ['En cours', 'indeterminate', 'In Progress'],
      ['Testing', 'indeterminate', 'Testing'], ['QA', 'indeterminate', 'Testing'],
      ['To Do', 'new', 'To Do'], ['À faire', 'new', 'To Do'],
      ['Done', 'done', 'Done'], ['Terminé(e)', 'done', 'Done'],
      ['Blocked', 'indeterminate', 'Blocked'], ['Blocked - Revue', 'indeterminate', 'Blocked'],
    ]) assert.equal(normalizeStatus(status(name, category)), expected, name);
  });
  check('unknown custom statuses still follow the Jira category', () => {
    assert.equal(normalizeStatus(status('Validation interne')), 'In Progress');
    assert.equal(normalizeStatus(status('Imprevue')), 'In Progress');
    assert.equal(normalizeStatus(status('Validation interne', 'new')), 'To Do');
    assert.equal(normalizeStatus(status('Validation interne', 'done')), 'Done');
    assert.equal(normalizeStatus({ name: 'Statut personnalisé' }), 'To Do');
  });
  check('Done requires the Jira done category, not the review label', () => {
    assert.equal(normalizeStatus({ name: 'Revue en cours' }), 'Testing');
    // Preserve existing category precedence if Jira explicitly categorizes a label as completed.
    assert.equal(normalizeStatus(status('Revue terminée', 'done')), 'Done');
  });
  check('rawStatus and Story Points survive normalization and adaptation', () => {
    const name = '  REVUE EN COURS  ';
    const normalized = issue(1, name);
    const data = dashboard([normalized]);
    assert.equal(normalized.rawStatus, name);
    assert.equal(data.tickets[0].rawStatus, name);
    assert.equal(data.tickets[0].status, 'Testing');
    assert.equal(data.tickets[0].points, 3);
    assert.equal(dashboard([issue(1, name, 'indeterminate', 0)]).tickets[0].points, 0);
    assert.equal(dashboard([issue(1, name, 'indeterminate', null)]).tickets[0].points, null);
  });

  global.window = global;
  global.localStorage = { getItem: () => null, setItem() { throw Error('Writes forbidden'); } };
  global.fetch = () => { throw Error('Network forbidden'); };
  require('../../shared/kpiCalculator');
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { calculateDashboardMetrics } = await server.ssrLoadModule('/services/dashboardMetrics.js');
    const { buildDashboardCharts } = await server.ssrLoadModule('/services/dashboardCharts.js');
    const { buildAnalysisMetrics } = await server.ssrLoadModule('/services/analysisMetrics.js');
    const { buildTeamMembers } = await server.ssrLoadModule('/services/teamMetrics.js');
    const { default: StatusChart } = await server.ssrLoadModule('/components/dashboard/charts/StatusChart.jsx');
    const { default: TeamTicketList } = await server.ssrLoadModule('/components/team/details/TeamTicketList.jsx');
    const context = { epicId: 'TEST-E1', sprintIds: ['1'], scope: 'All' };
    const data = dashboard([
      issue(1, 'Revue en cours'), issue(2, 'In Progress'), issue(3, 'Testing'),
      issue(4, 'To Do', 'new'), issue(5, 'Done', 'done'), issue(6, 'Blocked'),
      issue(7, 'Validation interne'),
    ]);
    const metrics = calculateDashboardMetrics(data, context);
    check('Dashboard distribution: review moves from In Progress to Testing, no duplicates', () => {
      const charts = buildDashboardCharts(metrics, 'All');
      assert.deepEqual(charts.statuses.map((s) => s.count), [1, 2, 2, 1, 1]);
      assert.equal(charts.totalTickets, 7);
      // The existing SVG <title> emits a React SSR warning; validate the rendered
      // legend and segments without changing that unrelated chart implementation.
      const savedError = console.error;
      let titleWarnings = 0;
      let html;
      console.error = (...args) => {
        if (String(args[0]).startsWith('React expects the `children` prop of <title>')) titleWarnings += 1;
        else savedError(...args);
      };
      try { html = renderToStaticMarkup(React.createElement(StatusChart, charts)); }
      finally { console.error = savedError; }
      if (titleWarnings) console.log('NOTE existing SVG title SSR warning; chart markup unchanged.');
      assert.match(html, /title="Testing : 2 \(29 %\)"/);
      assert.match(html, /title="En cours : 2 \(29 %\)"/);
      assert.match(html, /title="Done : 1 \(14 %\)"/);
      assert.match(html, /is-testing"[^>]*stroke-dasharray="28\.5714/);
    });
    check('Team details: Testing badge and active ticket, not delivered', () => {
      const members = buildTeamMembers(data, context);
      assert.equal(members.length, 1);
      assert.equal(members[0].jiraCompletedTickets, 1);
      assert.equal(members[0].activeTickets, 6);
      const review = members[0].linkedTickets.find((t) => t.id === 'TEST-1');
      assert.equal(review.rawStatus, 'Revue en cours');
      const html = renderToStaticMarkup(React.createElement(TeamTicketList, { tickets: [review] }));
      assert.match(html, />Testing<\/span>/);
      assert.doesNotMatch(html, />Done<\/span>/);
    });
    check('KPI and Analysis unchanged apart from the two distribution counters', () => {
      const before = { ...data, tickets: data.tickets.map((t) => t.id === 'TEST-1' ? { ...t, status: 'In Progress' } : t) };
      const beforeMetrics = calculateDashboardMetrics(before, context);
      const countersExcluded = ({ ticketsInProgress, ticketsTesting, ...kpis }) => kpis;
      assert.deepEqual(countersExcluded(metrics.kpis), countersExcluded(beforeMetrics.kpis));
      assert.equal(metrics.kpis.plannedStoryPoints, 21);
      assert.equal(metrics.kpis.deliveredStoryPoints, 3);
      assert.equal(metrics.kpis.velocity, 3);
      const analysis = buildAnalysisMetrics(data, context, null, metrics);
      const beforeAnalysis = buildAnalysisMetrics(before, context, null, beforeMetrics);
      for (const key of ['forecast', 'values', 'recommendations', 'matrix']) assert.deepEqual(analysis[key], beforeAnalysis[key]);
    });
    check('Bug in review remains open and retains its real Jira status', () => {
      const bugData = dashboard([issue(1, 'Revue en cours', 'indeterminate', 3, 'Bug')]);
      assert.equal(bugData.bugs[0].status, 'Open');
      assert.equal(bugData.bugs[0].jiraStatus, 'Revue en cours');
      const kpis = calculateDashboardMetrics(bugData, context).kpis;
      assert.equal(kpis.openBugs, 1);
      assert.equal(kpis.deliveredStoryPoints, 0);
      assert.equal(kpis.ticketsDone, 0);
    });
    console.log(`Jira review status: OK (${passed} local checks; no API/SQL)`);
  } finally {
    await server.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
