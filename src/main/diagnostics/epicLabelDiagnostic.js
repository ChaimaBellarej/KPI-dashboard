// Offline contract -> Live adapter -> actual React components. No API or persistence.
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');

function fixture(summary) {
  const epic = normalizeIssue({ key: 'SCRUM-7', fields: {
    summary, issuetype: { name: 'Epic', hierarchyLevel: 1 },
  } });
  assert.equal(epic.summary, summary, 'The contract must preserve the Jira summary');
  const ticket = normalizeIssue({ key: 'SCRUM-8', fields: {
    summary: 'Ticket', parent: { key: 'SCRUM-7' }, issuetype: { name: 'Task' },
    status: { name: 'Done', statusCategory: { key: 'done' } }, labels: ['web'],
    points: 3, sprint: [{ id: 2 }],
  } }, { storyPoints: 'points', sprint: 'sprint' });
  return toDashboardData({ project: { key: 'SCRUM' }, epics: [epic], tickets: [ticket],
    sprints: [{ id: 2, name: 'Sprint 0', state: 'active', startDate: '2026-09-07', endDate: '2026-09-21' }],
  });
}

function findSelect(node) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === 'select') return node;
  for (const child of React.Children.toArray(node.props?.children)) {
    const match = findSelect(child);
    if (match) return match;
  }
  return null;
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
  let count = 0;
  try {
    const load = async (path) => (await server.ssrLoadModule(path)).default;
    const Dashboard = await load('/components/dashboard/DashboardFilters.jsx');
    const Team = await load('/components/team/TeamFilters.jsx');
    const Analysis = await load('/components/analysis/AnalysisFilters.jsx');
    const Banner = await load('/components/dashboard/DashboardContextBanner.jsx');
    const { calculateDashboardMetrics } = await server.ssrLoadModule('/services/dashboardMetrics.js');
    const context = { epicId: 'SCRUM-7', sprintIds: ['2'], scope: 'All' };
    const baseline = calculateDashboardMetrics(fixture('Unchanged'), context).kpis;
    for (const [label, name] of [
      ['ampersand', 'Dashboard & User Experience'],
      ['accents', 'Équipe — amélioration de l’expérience'],
      ['quotes', 'L’équipe "Web" et \'Mobile\''],
      ['literal HTML characters', 'A < B > C & D'],
      ['HTML payload remains text', '<script>alert(1)</script><img src=x onerror="alert(2)">'],
      ['literal entity is not decoded', 'Documentation : &amp; &lt; &#38;'],
      ['encoded payload is not decoded', '&lt;script&gt;alert(1)&lt;/script&gt;'],
      ['empty name fallback', ''],
    ]) {
      const data = fixture(name);
      const expected = name || 'SCRUM-7';
      assert.equal(data.epics[0].name, expected);
      assert.equal(data.epics[0].id, 'SCRUM-7');
      assert.equal(data.epics[0].key, 'SCRUM-7');
      assert.equal(data.tickets[0].epicId, 'SCRUM-7');
      assert.deepEqual(data.epics[0].sprintIds, ['2']);
      const metrics = calculateDashboardMetrics(data, context);
      assert.deepEqual(metrics.kpis, baseline, 'Epic text must not affect filters or KPIs');
      const calls = [];
      const selectEpic = (id) => calls.push(id);
      const props = [
        [Dashboard, { epics: data.epics, sprints: data.sprints, context, onEpicChange: selectEpic }],
        [Team, { data, context, availableSprints: data.sprints, contextActions: { selectEpic },
          capabilities: {}, filters: { query: '', sort: 'attention' } }],
        [Analysis, { data, context, availableSprints: data.sprints, actions: { selectEpic } }],
      ];
      const escaped = renderToStaticMarkup(React.createElement('span', null, expected)).slice(6, -7);
      for (const [Component, componentProps] of props) {
        const select = findSelect(Component(componentProps));
        assert.equal(select.props.value, 'SCRUM-7');
        const option = React.Children.toArray(select.props.children)[0];
        assert.equal(option.props.value, 'SCRUM-7');
        assert.equal(option.props.children.at(-1), expected);
        select.props.onChange({ target: { value: 'SCRUM-7' } });
        const html = renderToStaticMarkup(React.createElement(Component, componentProps));
        assert.ok(html.includes(`SCRUM-7 · ${escaped}</option>`));
        assert.doesNotMatch(html, /<script|<img src=x/);
      }
      assert.deepEqual(calls, ['SCRUM-7', 'SCRUM-7', 'SCRUM-7']);
      const banner = renderToStaticMarkup(React.createElement(Banner, { data, context, metrics }));
      assert.ok(banner.includes(`SCRUM-7 · ${escaped}`));
      assert.doesNotMatch(banner, /<script|<img src=x/);
      if (label === 'ampersand') {
        // The old adapter supplied an already escaped label, then React escaped it again.
        const oldHtml = renderToStaticMarkup(React.createElement('span', null, name.replaceAll('&', '&amp;')));
        assert.ok(oldHtml.includes('Dashboard &amp;amp; User Experience'));
        assert.ok(banner.includes('Dashboard &amp; User Experience'));
        assert.ok(!banner.includes('Dashboard &amp;amp; User Experience'));
      }
      count += 1;
      console.log(`PASS ${label}: 3 selectors, banner, identifiers, callbacks and KPIs`);
    }
    console.log(`Epic labels: OK (${count} cases; offline React rendering; no API/SQL)`);
  } finally { await server.close(); }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
