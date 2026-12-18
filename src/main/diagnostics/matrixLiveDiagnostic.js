// Offline matrix regression tests. --serve exposes only simulated fixtures on localhost.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');
const { normalizeIssue } = require('../services/jiraDataContract');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const calculator = require('../../shared/kpiCalculator');
const fakeDataService = require('../../services/fakeDataService');

const context = { epicId: 'TEST-E1', sprintIds: ['1'], scope: 'All' };
function issue(id, type, priority, status) {
  return normalizeIssue({ key: `TEST-${id}`, fields: {
    summary: `Fixture ${id}`, issuetype: { name: type },
    priority: priority ? { name: priority } : undefined,
    status: { name: status, statusCategory: { key: status === 'Done' ? 'done' : 'indeterminate' } },
    parent: { key: context.epicId }, labels: ['web'], points: 3,
    sprint: [{ id: '1', name: 'Sprint fixture', state: 'active' }],
  } }, { storyPoints: 'points', sprint: 'sprint' });
}
function liveData(endDate = '2099-12-31') {
  return toDashboardData({
    project: { key: 'TEST', name: 'Offline fixture' },
    epics: [{ key: context.epicId, summary: 'Fixture epic', status: 'In Progress' }],
    sprints: [{ id: '1', name: 'Sprint fixture', state: 'active', startDate: '2099-12-01', endDate }],
    tickets: [
      issue(1, 'Task', 'High', 'Blocked'),
      issue(2, 'Bug', 'Highest', 'In Progress'),
      issue(3, 'Bug', null, 'In Progress'),
      issue(4, 'Bug', 'Medium', 'Blocked'),
      issue(5, 'Task', null, 'Blocked'),
      issue(6, 'Bug', 'P1-custom', 'Blocked'),
      issue(7, 'Task', 'Low', 'Blocked'),
      issue(8, 'Bug', 'Critical', 'Done'),
    ],
  }, { repository: {}, pullRequests: [] }, { metadata: { githubUsers: [] } });
}

function previewHtml(cases) {
  const payload = JSON.stringify(cases).replaceAll('<', '\\u003c');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Diagnostic matrice hors ligne</title></head><body><div id="fixture-root"></div><script type="module">
import React, { useState } from '/@id/react';
import { createRoot } from '/@id/react-dom/client';
import Matrix from '/components/analysis/ImpactUrgencyMatrix.jsx';
import Details from '/components/analysis/AnalysisDetailsDialog.jsx';
import '/styles/tailwind.css'; import '/styles/app.css';
const fixtures = ${payload};
function App() {
 const [index, setIndex] = useState(0); const [detail, setDetail] = useState(null);
 const [width, setWidth] = useState('1100px'); const fixture = fixtures[index];
 return React.createElement('main', { style: { maxWidth: width, margin: '24px auto', padding: '12px' } },
  React.createElement('h1', null, 'Diagnostic local — aucune API'),
  React.createElement('nav', { style: {display:'flex', gap:'12px', marginBottom:'16px', flexWrap:'wrap'} },
   ...fixtures.map((f,i) => React.createElement('button', {key:f.label,onClick:()=>{setIndex(i);setDetail(null);}},f.label)),
   ...['1100px','700px','460px'].map(w=>React.createElement('button',{key:w,onClick:()=>setWidth(w)},w))),
  React.createElement(Matrix, { key:index, matrix:fixture.matrix, selectionLabel:fixture.label, onOpenItem:item=>setDetail(fixture.details[item.kind+'-'+item.id]) }),
  detail && React.createElement(Details,{detail,contextLabel:fixture.label,onClose:()=>setDetail(null)}));
}
createRoot(document.getElementById('fixture-root')).render(React.createElement(App));
</script></body></html>`;
}

async function run() {
  global.window = global;
  global.localStorage = { getItem: () => null, setItem() { throw Error('Writes forbidden'); }, removeItem() { throw Error('Writes forbidden'); } };
  global.fetch = () => { throw Error('Network calls forbidden'); };
  global.KpiCalculator = calculator;
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const serve = process.argv.includes('--serve');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: !serve, hmr: false, host: '127.0.0.1', port: 4179, strictPort: true }, appType: 'custom' });
  let listening = false;
  try {
    const React = require('react');
    const { renderToStaticMarkup } = require('react-dom/server');
    const { calculateDashboardMetrics } = await server.ssrLoadModule('/services/dashboardMetrics.js');
    const { buildAnalysisMetrics, buildMatrixItemDetail } = await server.ssrLoadModule('/services/analysisMetrics.js');
    const { buildDashboardAlerts } = await server.ssrLoadModule('/services/dashboardAlerts.js');
    const { default: Matrix } = await server.ssrLoadModule('/components/analysis/ImpactUrgencyMatrix.jsx');
    const { default: Details } = await server.ssrLoadModule('/components/analysis/AnalysisDetailsDialog.jsx');
    const make = (data, selectedContext) => {
      const metrics = calculateDashboardMetrics(data, selectedContext);
      return buildAnalysisMetrics(data, selectedContext, null, metrics);
    };
    const data = liveData();
    const before = JSON.stringify(data);
    const analysis = make(data, context);
    const matrix = analysis.matrix;
    assert.equal(matrix.mode, 'live-prioritization');
    assert.deepEqual(matrix.items.map(item => item.id), ['TEST-4', 'TEST-1', 'TEST-7']);
    assert.deepEqual(matrix.unclassifiedItems.map(item => item.id), ['TEST-2', 'TEST-3', 'TEST-6', 'TEST-5']);
    const all = [...matrix.items, ...matrix.unclassifiedItems];
    assert.equal(new Set(all.map(item => item.id)).size, all.length, 'Blocked Jira bug counted only once');
    assert.equal(all.find(item => item.id === 'TEST-2').priorityLevel, 'high');
    assert.equal(all.find(item => item.id === 'TEST-2').followUpLevel, null, 'No age/SLA null-to-zero urgency');
    assert.equal(all.find(item => item.id === 'TEST-3').priorityLevel, null);
    assert.equal(all.find(item => item.id === 'TEST-6').priorityLevel, null, 'Custom priority is not implicitly low');
    assert.equal(all.find(item => item.id === 'TEST-5').followUpLevel, 'high');
    assert.ok(all.every(item => item.impact === undefined && item.urgency === undefined));
    assert.ok(matrix.items.every(item => item.followUpLevel === 'high'));
    assert.equal(JSON.stringify(make(liveData(null), context).matrix), JSON.stringify(matrix), 'No invented deadline-based urgency');
    assert.equal(JSON.stringify(analysis.recommendations), JSON.stringify(buildDashboardAlerts(data, analysis.metrics, context)), 'Recommendations unchanged');
    assert.equal(JSON.stringify(analysis.forecast), JSON.stringify(global.PerformanceKpiService.calculateDeliveryForecast(analysis.metrics.kpis, { isActive:analysis.metrics.isCurrentSprint, daysRemaining:analysis.metrics.daysRemaining })), 'Global risk unchanged');
    const liveHtml = renderToStaticMarkup(React.createElement(Matrix, { matrix, selectionLabel:'Fixture', onOpenItem() {} }));
    assert.match(liveHtml, /Priorisation des éléments à surveiller/);
    assert.match(liveHtml, /Non classé/);
    assert.doesNotMatch(liveHtml, /Impact Fort|Urgence Forte|action immédiate|NaN|undefined/);
    for (const item of all) {
      const detail = buildMatrixItemDetail(item, data);
      const html = renderToStaticMarkup(React.createElement(Details, { detail, contextLabel:'Fixture', onClose() {} }));
      assert.match(html, /Impact métier<\/dt><dd>Indisponible/);
      assert.match(html, /Urgence renseignée dans Jira<\/dt><dd>Indisponible/);
      assert.match(html, /règles internes/);
      assert.doesNotMatch(html, /NaN|undefined/);
      assert.equal(detail.items.length, 1);
    }
    assert.equal(JSON.stringify(data), before, 'Live source untouched');

    // Compare exact Mock matrix and detail objects to the committed implementation.
    const baselineSource = execFileSync('git', ['show', 'HEAD:src/renderer/services/analysisMetrics.js'], {encoding:'utf8'})
      .replace(/^import .*;\r?\n/gm, '').replace(/export \{[\s\S]*$/, 'module.exports = { buildMatrix, buildMatrixItemDetail };');
    const baseline = { module: { exports: {} } };
    vm.runInNewContext(baselineSource, baseline);
    const mock = fakeDataService.getDashboardData();
    const mockBefore = JSON.stringify(mock);
    let mockAnalysis;
    for (const epic of mock.epics) for (const scope of ['All','Web','Mobile']) {
      const selected = {epicId:epic.id,sprintIds:[String(mock.currentSprint.id)],scope};
      const result = make(mock, selected);
      const expected = baseline.module.exports.buildMatrix(mock, result.metrics, selected);
      assert.equal(JSON.stringify(result.matrix), JSON.stringify(expected));
      for (const item of result.matrix.items) assert.equal(JSON.stringify(buildMatrixItemDetail(item,mock)), JSON.stringify(baseline.module.exports.buildMatrixItemDetail(item,mock)));
      if (epic.id === 'EPIC-TASK' && scope === 'All') mockAnalysis = result;
    }
    assert.equal(JSON.stringify(mock), mockBefore);
    const mockHtml = renderToStaticMarkup(React.createElement(Matrix,{matrix:mockAnalysis.matrix,selectionLabel:'Mock',onOpenItem(){}}));
    assert.match(mockHtml,/Matrice Impact × Urgence/);
    assert.match(mockHtml,/action immédiate/);
    assert.doesNotMatch(mockHtml,/Non classé|Signal de suivi/);
    console.log('Matrix Live diagnostic: OK (offline Live, Mock baseline, React SSR, unchanged risk/recommendations)');
    if (serve) {
      const cases = [
        {label:'Live simulé',data,analysis},
        {label:'Mock',data:mock,analysis:mockAnalysis},
      ].map(item=>({label:item.label,matrix:item.analysis.matrix,details:Object.fromEntries([...item.analysis.matrix.items,...(item.analysis.matrix.unclassifiedItems||[])].map(value=>[value.kind+'-'+value.id,buildMatrixItemDetail(value,item.data)]))}));
      server.middlewares.use('/__matrix-test', async (req,res,next) => {
        if(req.url !== '/' && req.url !== '') return next();
        res.setHeader('Content-Type','text/html; charset=utf-8');
        res.end(await server.transformIndexHtml('/__matrix-test',previewHtml(cases)));
      });
      await server.listen(); listening = true;
      console.log('Isolated UI: http://127.0.0.1:4179/__matrix-test');
    }
  } finally { if (!listening) await server.close(); }
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});
