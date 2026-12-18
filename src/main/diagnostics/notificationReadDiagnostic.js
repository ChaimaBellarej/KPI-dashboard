// Isolated React/Electron integration test: no application startup, API, SQL or real user storage.
const path = require('node:path');

async function electronTest(url) {
  const { app, BrowserWindow, session } = require('electron');
  const origin = new URL(url).origin;
  const timer = setTimeout(() => app.exit(1), 60000);
  await app.whenReady();
  const isolated = session.fromPartition('notification-read-diagnostic');
  isolated.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !details.url.startsWith(`${origin}/`) });
  });
  const win = new BrowserWindow({ show: false, webPreferences: {
    session: isolated, nodeIntegration: false, contextIsolation: true, sandbox: true,
  } });
  await win.loadURL(url);
  let result;
  while (!result) {
    result = await win.webContents.executeJavaScript('window.__notificationTestResult || null');
    if (!result) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  for (const label of result.passed) console.log(`PASS ${label}`);
  if (result.error) console.error(`FAIL ${result.error}`);
  else console.log(`Notification read state: OK (${result.passed.length} checks; isolated React DOM)`);
  clearTimeout(timer);
  win.destroy();
  app.exit(result.error ? 1 : 0);
}

function fixtureModule(datasets) {
  return `
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import NotificationBell from '/components/notifications/NotificationBell.jsx';
import '/styles/tailwind.css';
import '/styles/app.css';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const datasets = ${JSON.stringify(datasets)};
const passed = [];
const storageKey = 'comdev-read-notifications';
const host = document.getElementById('root');
let root = createRoot(host);
let props;
let selected = [];
let navigated = [];
function expect(value, label) { if (!value) throw Error(label); }
function check(label) { passed.push(label); }
const items = () => [...document.querySelectorAll('.react-notification-item')];
const unread = () => Number(document.querySelector('.react-notification-badge')?.textContent || 0);
async function render(changes = {}) {
  props = { ...props, ...changes };
  await act(async () => root.render(React.createElement(React.StrictMode, null, React.createElement(NotificationBell, props))));
}
async function click(element) {
  expect(element, 'Missing clickable element');
  await act(async () => element.click());
}
function button(text) { return [...document.querySelectorAll('button')].find((node) => node.textContent.includes(text)); }
async function mount(alerts) {
  await act(async () => root.unmount());
  root = createRoot(host);
  selected = []; navigated = [];
  props = { alerts, open: true, loading: false, error: '', context: null,
    onToggle() {}, onSelect: (item) => selected.push(item), onNavigate: (page) => navigated.push(page) };
  await render();
}
try {
  // Five controlled alerts exercise exact decrement semantics independently of generation rules.
  const fixture = ['criticalBug', 'blockedTicket', 'completion', 'reliability', 'deadline'].map((kind, index) => ({
    id: 'fixture-' + index, kind, tone: index === 0 ? 'critical' : 'warning',
    toneLabel: index === 0 ? 'Critique' : 'À surveiller', title: 'Notification ' + index,
    description: 'Controlled fixture', page: index === 4 ? 'dashboard' : 'analysis',
  }));
  localStorage.clear();
  await mount(fixture);
  expect(unread() === 5 && items().length === 5, 'Initial five unread');
  await click(items()[0]);
  expect(unread() === 4 && items()[0].classList.contains('is-read'), 'First click marks read');
  // Keep the production opacity transition; wait for its final rendered state.
  for (let attempt = 0; attempt < 20 && getComputedStyle(items()[0].querySelector('i')).opacity !== '0'; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  expect(getComputedStyle(items()[0].querySelector('i')).opacity === '0', 'Unread indicator hidden');
  expect(items().slice(1).every((node) => !node.classList.contains('is-read')), 'Other states preserved');
  expect(selected.length === 1 && selected[0].id === fixture[0].id, 'Normal selection preserved once');
  check('first click: 5 → 4, indicator hidden, other notifications and action preserved');
  const stored = localStorage.getItem(storageKey);
  await click(items()[0]);
  expect(unread() === 4 && localStorage.getItem(storageKey) === stored && selected.length === 2, 'Repeat is idempotent');
  check('second click on read notification: still 4, no duplicate persisted ID');
  await click(items()[1]);
  expect(unread() === 3 && JSON.parse(localStorage.getItem(storageKey)).length === 2, 'Second distinct click');
  check('different notification: 4 → 3');
  await render({ open: false });
  expect(!document.querySelector('.react-notification-panel') && unread() === 3, 'Closed panel count');
  await render({ open: true });
  expect(items().filter((node) => node.classList.contains('is-read')).length === 2, 'Reopen read state');
  await mount(fixture);
  expect(unread() === 3 && items()[0].classList.contains('is-read'), 'Persisted state on remount');
  check('closing/reopening and complete remount retain read state in existing storage');
  await click(button('Critiques'));
  expect(items().length === 1 && unread() === 3, 'Filter does not change unread count');
  await click(items()[0]);
  expect(unread() === 3, 'Read item in filtered list');
  await click(button('Échéances'));
  expect(items().length === 1 && items()[0].textContent.includes('Notification 4'), 'Deadline tab');
  await click(items()[0]);
  expect(unread() === 2 && selected.at(-1).page === 'dashboard', 'Filtered selection action');
  await click(button('À surveiller'));
  expect(items().length === 3, 'Watch tab unchanged');
  await click(button('Toutes'));
  expect(items().length === 5, 'Read items never removed');
  check('all category filters and selection actions preserved; badge counts entire context');
  await click(button('Tout marquer lu'));
  expect(unread() === 0 && !document.querySelector('.react-notification-badge'), 'Zero hides bell badge');
  expect(document.querySelector('.react-notification-panel__title strong').textContent === '0', 'Panel count zero');
  expect(button('Tout marquer lu').disabled && items().length === 5, 'Bulk-read and list retained');
  await click(button('Voir l’analyse'));
  expect(navigated.join() === 'analysis', 'Footer navigation');
  check('mark-all: zero badge hidden, panel shows zero, notifications retained, footer navigation intact');
  const fresh = { ...fixture[0], id: 'new-notification' };
  await render({ alerts: [fixture[0], fresh] });
  expect(unread() === 1 && items()[0].classList.contains('is-read') && !items()[1].classList.contains('is-read'), 'Context IDs');
  check('context/list change: existing read IDs retained, only new IDs counted');
  localStorage.clear();
  await mount(fixture);
  await render({ onSelect: (item) => {
    selected.push(item);
    props = { ...props, open: false };
    root.render(React.createElement(React.StrictMode, null, React.createElement(NotificationBell, props)));
  } });
  await click(items()[0]);
  expect(!document.querySelector('.react-notification-panel') && unread() === 4 && selected.length === 1, 'Navigation closes panel after marking');
  await render({ open: true });
  expect(items()[0].classList.contains('is-read') && unread() === 4, 'Navigation does not lose read update');
  check('selection closes panel immediately like Header navigation; badge and reopened item remain synchronized');
  for (const [mode, alerts] of Object.entries(datasets)) {
    localStorage.clear();
    const original = JSON.stringify(alerts);
    expect(alerts.length > 0 && new Set(alerts.map((item) => item.id)).size === alerts.length, mode + ' unique alerts');
    await mount(alerts);
    expect(unread() === alerts.length, mode + ' initial count');
    for (let index = 0; index < alerts.length; index += 1) {
      await click(items()[index]);
      expect(unread() === alerts.length - index - 1, mode + ' count after click');
      await click(items()[index]);
      expect(unread() === alerts.length - index - 1, mode + ' repeat count');
    }
    expect(JSON.stringify(alerts) === original && items().length === alerts.length, mode + ' immutable generation');
    check(mode + ': actual alertCenterService alerts, exact unread counts, repeated clicks and unchanged payloads');
  }
  // Storage may be unavailable: in-memory read state must still update immediately.
  localStorage.clear();
  await mount(fixture);
  const save = Storage.prototype.setItem;
  Storage.prototype.setItem = () => { throw Error('Storage blocked by fixture'); };
  try { await click(items()[0]); expect(unread() === 4, 'Storage failure does not block read/navigation'); }
  finally { Storage.prototype.setItem = save; }
  check('unavailable persistence: immediate state and normal action still work');
  window.__notificationTestResult = { passed };
} catch (error) { window.__notificationTestResult = { passed, error: error.stack }; }
`;
}

async function run() {
  const fs = require('node:fs');
  const os = require('node:os');
  const assert = require('node:assert/strict');
  const { spawn } = require('node:child_process');
  const { createServer } = await import('vite');
  global.window = global;
  global.localStorage = { getItem: () => null, setItem() { throw Error('Real storage forbidden'); } };
  global.fetch = () => { throw Error('External requests forbidden'); };
  require('../../shared/kpiCalculator');
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  let source;
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, appType: 'custom', plugins: [{
    name: 'notification-read-fixture',
    resolveId(id) { if (id === '/notification-read-fixture.js') return '\0notification-read-fixture'; },
    load(id) { if (id === '\0notification-read-fixture') return source; },
    configureServer(vite) {
      vite.middlewares.use(async (req, res, next) => {
        if (req.url !== '/notification-read-test') return next();
        try {
          const html = await vite.transformIndexHtml(req.url, '<div id="root"></div><script type="module" src="/notification-read-fixture.js"></script>');
          res.setHeader('Content-Type', 'text/html'); res.end(html);
        } catch (error) { next(error); }
      });
    },
  }] });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'comdev-notification-test-'));
  try {
    const { buildAlertCenter } = await server.ssrLoadModule('/services/alertCenterService.js');
    const mock = require('../../services/fakeDataService').getDashboardData();
    const mockBefore = JSON.stringify(mock);
    const mockContext = { epicId: 'EPIC-TASK', sprintIds: ['SPR-06'], scope: 'All' };
    const { normalizeIssue } = require('../services/jiraDataContract');
    const { toDashboardData } = require('../services/jiraDashboardAdapter');
    const live = toDashboardData({ project: { key: 'TEST' }, epics: [{ key: 'TEST-E1', summary: 'Offline' }],
      sprints: [{ id: 1, name: 'Offline sprint', state: 'active', startDate: '2099-01-01', endDate: '2099-01-15' }],
      tickets: [normalizeIssue({ key: 'TEST-1', fields: { summary: 'Blocked fixture', issuetype: { name: 'Story' },
        parent: { key: 'TEST-E1' }, status: { name: 'Blocked', statusCategory: { key: 'indeterminate' } },
        priority: { name: 'High' }, labels: ['web'], points: 5, sprint: [{ id: 1 }],
      } }, { storyPoints: 'points', sprint: 'sprint' })],
    });
    const liveBefore = JSON.stringify(live);
    const datasets = {
      Mock: buildAlertCenter(mock, mockContext).alerts,
      'Live simulated': buildAlertCenter(live, { epicId: 'TEST-E1', sprintIds: ['1'], scope: 'All' }).alerts,
    };
    assert.equal(JSON.stringify(mock), mockBefore);
    assert.equal(JSON.stringify(live), liveBefore);
    source = fixtureModule(datasets);
    await server.listen();
    const url = `http://127.0.0.1:${server.httpServer.address().port}/notification-read-test`;
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const child = spawn(require('electron'), [__filename, '--notification-read-test', url, `--user-data-dir=${profile}`], { env, stdio: 'inherit', windowsHide: true });
    const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
    if (code !== 0) throw Error(`Isolated Electron diagnostic exited with ${code}`);
  } finally {
    await server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  }
}

if (process.versions.electron) {
  electronTest(process.argv[process.argv.indexOf('--notification-read-test') + 1]).catch((error) => {
    console.error(error); require('electron').app.exit(1);
  });
} else {
  run().catch((error) => { console.error(error); process.exitCode = 1; });
}
