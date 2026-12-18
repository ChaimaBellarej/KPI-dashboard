// Offline checks of the actual React banner. No environment, API, SQL or snapshots.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const fakeData = require('../../services/fakeDataService');

const sprint0 = Object.freeze({
  id: '2', name: 'SCRUM Sprint 0', state: 'active',
  startDate: '2026-09-07T13:32:54.537Z', endDate: '2026-09-21T13:32:54.537Z',
});
const sprint1 = Object.freeze({
  id: '1', name: 'SCRUM Sprint 1', state: 'future', startDate: null, endDate: null,
});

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
    const { default: Banner } = await server.ssrLoadModule('/components/dashboard/DashboardContextBanner.jsx');
    const { calculateDashboardMetrics } = await server.ssrLoadModule('/services/dashboardMetrics.js');
    const { buildAnalysisMetrics } = await server.ssrLoadModule('/services/analysisMetrics.js');
    function view(sprints, epicId = 'SCRUM-7') {
      const props = {
        data: { source: 'jira', project: { key: 'SCRUM' }, epics: [{ id: epicId }] },
        context: { epicId, scope: 'All' },
        metrics: { selectedSprints: sprints, kpis: { totalTickets: 0 } },
      };
      const before = structuredClone(props);
      const html = renderToStaticMarkup(React.createElement(Banner, props));
      assert.deepEqual(props, before, 'Rendering must not mutate dates, Jira state or metrics');
      assert.doesNotMatch(html, /NaN|undefined|1970|2960/);
      return html;
    }
    function unavailable(sprints) {
      const html = view(sprints);
      assert.ok(html.includes('Durée indisponible'));
      assert.doesNotMatch(html, /\d+ semaines?/);
      return html;
    }
    check('SCRUM-5 / Sprint 0: two valid dates retain 2 weeks and active state', () => {
      const html = view([sprint0], 'SCRUM-5');
      assert.match(html, />2 semaines<\/small>/);
      assert.ok(html.includes('07 sept. 2026 → 21 sept. 2026'));
      assert.ok(html.includes('En cours'));
    });
    for (const [label, patch] of [
      ['missing start', { startDate: null }], ['missing end', { endDate: null }],
      ['undefined dates', { startDate: undefined, endDate: undefined }],
      ['empty dates', { startDate: '', endDate: '' }],
      ['whitespace dates', { startDate: '  ', endDate: '\t' }],
      ['invalid start', { startDate: 'not-a-date' }],
      ['invalid end', { endDate: '2026-13-45' }],
      ['impossible calendar day', { startDate: '2026-02-30T12:00:00Z' }],
      ['non-leap February 29', { startDate: '2026-02-29' }],
      ['invalid Date object', { startDate: new Date(NaN) }],
      ['non-date types', { startDate: false, endDate: 0 }],
      ['reversed dates', { startDate: sprint0.endDate, endDate: sprint0.startDate }],
    ]) {
      check(label, () => { unavailable([{ ...sprint0, ...patch }]); });
    }
    check('SCRUM-7 / Sprint 1: null dates, unavailable duration, future state preserved', () => {
      const html = unavailable([sprint1]);
      assert.ok(html.includes('Dates non renseignées'));
      assert.ok(html.includes('À venir'));
    });
    check('SCRUM-7 / Sprint 0 + Sprint 1: no artificial or partial aggregate duration', () => {
      for (const selection of [[sprint0, sprint1], [sprint1, sprint0]]) {
        const html = unavailable(selection);
        assert.ok(html.includes('Dates non renseignées'));
        assert.ok(!html.includes('07 sept. 2026 → 21 sept. 2026'));
      }
    });
    check('a single incomplete or invalid sprint invalidates the whole duration', () => {
      for (const value of [null, undefined, '', ' ', 'invalid']) {
        unavailable([sprint0, { ...sprint0, id: '3', startDate: value }]);
        unavailable([sprint0, { ...sprint0, id: '3', endDate: value }]);
      }
      // A start from one sprint and an end from another must not form a period.
      unavailable([{ ...sprint0, startDate: null }, { ...sprint0, endDate: null }]);
    });
    check('multiple complete sprints retain the existing earliest-start/latest-end rule', () => {
      const later = { ...sprint0, id: '3', startDate: '2026-10-05T13:32:54.537Z', endDate: '2026-10-19T13:32:54.537Z' };
      for (const selection of [[sprint0, later], [later, sprint0]]) {
        assert.match(view(selection), />6 semaines<\/small>/);
      }
    });
    check('empty selection and same-day valid interval', () => {
      unavailable([]);
      assert.match(view([{ ...sprint0, endDate: sprint0.startDate }]), />1 semaine<\/small>/);
    });
    check('valid leap day and timezone offsets remain usable', () => {
      assert.match(view([{ ...sprint0, startDate: '2024-02-29T23:00:00-02:00', endDate: '2024-03-07T23:00:00-02:00' }]), />1 semaine<\/small>/);
    });
    check('closed state remains independent of missing dates', () => {
      assert.ok(unavailable([{ ...sprint1, state: 'closed' }]).includes('Terminé'));
    });
    check('Mock: 135 valid banner renderings match the localized fixture fingerprint', () => {
      const data = fakeData.getDashboardData();
      const hash = crypto.createHash('sha256');
      let count = 0;
      for (let mask = 1; mask < 2 ** data.sprints.length; mask += 1) {
        const selectedSprints = data.sprints.filter((_, index) => mask & (2 ** index));
        for (const epic of data.epics) for (const scope of ['All', 'Web', 'Mobile']) {
          const context = { epicId: epic.id, sprintIds: selectedSprints.map((sprint) => sprint.id), scope };
          const beforeMetrics = calculateDashboardMetrics(data, context);
          const beforeAnalysis = buildAnalysisMetrics(data, context, null, beforeMetrics);
          hash.update(renderToStaticMarkup(React.createElement(Banner, {
            data, context, metrics: { selectedEpic: epic, selectedSprints, kpis: { totalTickets: 0 } },
          })));
          const afterMetrics = calculateDashboardMetrics(data, context);
          assert.deepEqual(afterMetrics, beforeMetrics);
          assert.deepEqual(buildAnalysisMetrics(data, context, null, afterMetrics), beforeAnalysis);
          count += 1;
        }
      }
      assert.equal(count, 135);
      assert.equal(hash.digest('hex'), 'cce45662d8fa446f95c824a6823c78065c0d0a6e662c3851233b446b29a22913');
    });
    console.log(`Sprint duration: OK (${passed} checks; React rendering; no API/SQL)`);
  } finally { await server.close(); }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
