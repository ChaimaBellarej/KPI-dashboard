const { app, BrowserWindow, ipcMain, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { loadEnvironment } = require('./src/main/config/env');

loadEnvironment(path.join(__dirname, '.env'));

const dataProvider = require('./src/main/providers/dataProvider');
const { registerDataHandlers } = require('./src/main/ipc/dataHandlers');
const { registerKpiSettingsHandlers } = require('./src/main/ipc/kpiSettingsHandlers');
const { registerSnapshotHandlers } = require('./src/main/ipc/snapshotHandlers');
const { registerAuthHandlers } = require('./src/main/ipc/authHandlers');
const { registerReportHandlers } = require('./src/main/ipc/reportHandlers');
const { registerAiAnalysisHandlers } = require('./src/main/ipc/aiAnalysisHandlers');
const jiraService = require('./src/main/services/jiraService');
const githubService = require('./src/main/services/githubService');
const databaseService = require('./src/main/services/databaseService');
const databaseSchemaService = require('./src/main/services/databaseSchemaService');
const kpiSettingsService = require('./src/main/services/kpiSettingsService');
const kpiSettingsRepository = require('./src/main/repositories/kpiSettingsRepository');
const snapshotService = require('./src/main/services/snapshotService');
const snapshotRepository = require('./src/main/repositories/snapshotRepository');
const adminUserRepository = require('./src/main/repositories/adminUserRepository');
const adminRememberSessionRepository = require('./src/main/repositories/adminRememberSessionRepository');
const authService = require('./src/main/services/authService');
const rememberSessionStore = require('./src/main/services/rememberSessionStore');
const sprintReportPdfService = require('./src/main/services/sprintReportPdfService');
const geminiSprintAnalysisService = require('./src/main/services/geminiSprintAnalysisService');
const thresholdRules = require('./src/shared/kpiThresholdRules');
const kpiHistoryCalculator = require('./src/shared/kpiHistoryCalculator');
const { linkJiraAndGitHub } = require('./src/main/services/jiraGithubLinkService');
const { runBurndownDiagnostic } = require('./src/main/diagnostics/burndownDiagnostic');

const isDevelopment = process.argv.includes('--dev');
const shouldTestJira = process.argv.includes('--test-jira');
const shouldTestGitHub = process.argv.includes('--test-github');
const shouldTestJiraGithub = process.argv.includes('--test-jira-github');
const shouldTestSql = process.argv.includes('--test-sql');
const shouldInitSql = process.argv.includes('--init-sql');
const shouldTestSqlSettings = process.argv.includes('--test-sql-settings');
const shouldTestSnapshot = process.argv.includes('--test-snapshot');
const shouldTestHistory = process.argv.includes('--test-history');
const shouldTestAuth = process.argv.includes('--test-auth');
const shouldTestBurndown = process.argv.includes('--test-burndown');
const appIconPath = path.join(
  __dirname,
  'src',
  'assets',
  'icons',
  process.platform === 'win32' ? 'kpi.ico' : 'kpi.png',
);
let mainWindow = null;
let authDiagnosticUserData = null;

if (shouldTestAuth) {
  authDiagnosticUserData = fs.mkdtempSync(path.join(app.getPath('temp'), 'comdev-auth-test-'));
  app.setPath('userData', authDiagnosticUserData);
}

if (!app.isPackaged) {
  app.setPath('sessionData', path.join(app.getPath('temp'), 'com-dev-kpi', 'session-data'));
}

function createMainWindow() {
  const windowIcon = nativeImage.createFromPath(appIconPath);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 640,
    minHeight: 560,
    show: false,
    backgroundColor: '#F7F9F5',
    title: 'Com&Dev KPI',
    icon: windowIcon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  if (process.platform === 'win32' || process.platform === 'linux') {
    mainWindow.setIcon(windowIcon);
  }

  mainWindow.loadFile(path.join(__dirname, 'dist-renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDevelopment) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

ipcMain.handle('app:get-info', () => ({
  name: app.getName(),
  version: app.getVersion(),
  platform: process.platform,
}));

ipcMain.handle('dashboard:refresh', async () => {
  authService.requireAuthenticated();
  return {
    success: true,
    synchronizedAt: new Date().toISOString(),
  };
});

registerAuthHandlers(ipcMain, authService);
registerDataHandlers(ipcMain, dataProvider, authService);
registerKpiSettingsHandlers(ipcMain, kpiSettingsService, authService);
registerSnapshotHandlers(ipcMain, snapshotService, authService);
registerReportHandlers(ipcMain, sprintReportPdfService, authService, BrowserWindow);
registerAiAnalysisHandlers(ipcMain, geminiSprintAnalysisService, authService);

async function runJiraDiagnostic() {
  const configuration = jiraService.getConfigurationStatus();
  if (!configuration.configured) {
    console.error(`[Jira] Configuration incomplète : ${configuration.missing.join(', ')}`);
    return false;
  }

  try {
    const account = await jiraService.verifyAuthentication();
    console.log(`[Jira] Authentification réussie : ${account.displayName || account.accountId}`);
    const jiraData = await jiraService.getProjectData();
    console.log('[Jira] Données normalisées :', JSON.stringify({
      project: jiraData.project,
      counts: {
        epics: jiraData.epics.length,
        sprints: jiraData.sprints.length,
        tickets: jiraData.tickets.length,
      },
      sampleTicket: jiraData.tickets[0] || null,
      retrievedAt: jiraData.retrievedAt,
    }, null, 2));
    return true;
  } catch (error) {
    console.error(`[Jira] ${error.code || 'JIRA_ERROR'} : ${error.message}`);
    return false;
  }
}

async function runGitHubDiagnostic() {
  const configuration = githubService.getConfigurationStatus();
  if (!configuration.configured) {
    console.error(`[GitHub] Configuration incomplète : ${configuration.missing.join(', ')}`);
    return false;
  }

  try {
    const account = await githubService.verifyAuthentication();
    console.log(`[GitHub] Authentification réussie : ${account.login}`);
    const githubData = await githubService.getRepositoryData();
    console.log('[GitHub] Données normalisées :', JSON.stringify({
      repository: githubData.repository,
      counts: {
        branches: githubData.stats.branches,
        commits: githubData.stats.commits,
        pullRequests: githubData.stats.pullRequests,
        mergedPullRequests: githubData.stats.mergedPullRequests,
      },
      authors: githubData.stats.authors,
      reviewers: githubData.stats.reviewers,
      jiraKeys: [...new Set([
        ...githubData.branches.map((branch) => branch.jiraKey),
        ...githubData.commits.map((commit) => commit.jiraKey),
        ...githubData.pullRequests.map((pullRequest) => pullRequest.jiraKey),
      ].filter(Boolean))],
      sampleCommit: githubData.commits[0] || null,
      samplePullRequest: githubData.pullRequests[0] || null,
      retrievedAt: githubData.retrievedAt,
    }, null, 2));
    return true;
  } catch (error) {
    console.error(`[GitHub] ${error.code || 'GITHUB_ERROR'} : ${error.message}`);
    return false;
  }
}

async function runJiraGithubDiagnostic() {
  const jiraConfiguration = jiraService.getConfigurationStatus();
  const githubConfiguration = githubService.getConfigurationStatus();
  const missing = [...jiraConfiguration.missing, ...githubConfiguration.missing];
  if (missing.length) {
    console.error(`[Jira + GitHub] Configuration incomplète : ${missing.join(', ')}`);
    return false;
  }

  try {
    const [jiraData, githubData] = await Promise.all([
      jiraService.getProjectData(),
      githubService.getRepositoryData(),
    ]);
    const linkedData = linkJiraAndGitHub({
      tickets: jiraData.tickets,
      commits: githubData.commits,
      pullRequests: githubData.pullRequests,
    });
    const requestedKeys = ['SCRUM-8', 'SCRUM-9', 'SCRUM-10', 'SCRUM-11', 'SCRUM-12'];
    const associations = requestedKeys.map((key) => {
      const ticket = linkedData.tickets.find((item) => item.key === key);
      if (!ticket) return { key, found: false };
      return {
        key,
        found: true,
        status: ticket.status,
        assignee: ticket.assignee,
        githubUser: ticket.github.matchedGitHubUser,
        commits: ticket.github.commitCount,
        authoredCommits: ticket.github.authoredCommitCount,
        mergeCommits: ticket.github.mergeCommitCount,
        pullRequests: ticket.github.pullRequestCount,
        mergedPullRequests: ticket.github.mergedPullRequestCount,
        reviews: ticket.github.reviewCount,
        approvals: ticket.github.approvalCount,
        reviewers: ticket.github.reviewers,
        approvers: ticket.github.approvers,
        primaryAuthor: ticket.github.primaryAuthor,
      };
    });

    console.log('[Jira + GitHub] Associations normalisées :', JSON.stringify({
      project: jiraData.project,
      repository: githubData.repository,
      linkedTicketCount: linkedData.metadata.linkedTicketCount,
      associations,
      unlinkedGithub: {
        commits: linkedData.unlinkedGithub.commitCount,
        pullRequests: linkedData.unlinkedGithub.pullRequestCount,
        reviews: linkedData.unlinkedGithub.reviewCount,
        total: linkedData.unlinkedGithub.totalCount,
        commitJiraKeys: [...new Set(
          linkedData.unlinkedGithub.commits.map((item) => item.jiraKey).filter(Boolean),
        )],
        pullRequestJiraKeys: [...new Set(
          linkedData.unlinkedGithub.pullRequests.map((item) => item.jiraKey).filter(Boolean),
        )],
      },
    }, null, 2));
    return true;
  } catch (error) {
    console.error(`[Jira + GitHub] ${error.code || 'INTEGRATION_ERROR'} : ${error.message}`);
    return false;
  }
}

async function runSqlDiagnostic() {
  const configuration = databaseService.getConfigurationStatus();
  if (!configuration.configured) {
    const detail = configuration.unsupportedAuthentication
      ? `mode d'authentification non pris en charge : ${configuration.authMode}`
      : `variables manquantes : ${configuration.missing.join(', ')}`;
    console.error(`[SQL] Configuration incomplète : ${detail}`);
    return false;
  }

  try {
    const diagnostic = await databaseService.runDiagnostic();
    console.log(`[SQL] Connected: ${diagnostic.connected}`);
    console.log(`[SQL] Database: ${diagnostic.databaseName}`);
    console.log(`[SQL] Login: ${diagnostic.loginName}`);
    console.log(`[SQL] Version: ${String(diagnostic.version || '').replace(/\s+/g, ' ').trim()}`);
    return true;
  } catch (error) {
    console.error(`[SQL] ${error.code || 'SQL_ERROR'} : ${error.message}`);
    return false;
  } finally {
    try {
      await databaseService.close();
    } catch (error) {
      console.error(`[SQL] ${error.code || 'SQL_CLOSE_FAILED'} : ${error.message}`);
    }
  }
}

async function runSqlSchemaInitialization() {
  const configuration = databaseService.getConfigurationStatus();
  if (!configuration.configured) {
    const detail = configuration.unsupportedAuthentication
      ? `mode d'authentification non pris en charge : ${configuration.authMode}`
      : `variables manquantes : ${configuration.missing.join(', ')}`;
    console.error(`[SQL] Configuration incomplète : ${detail}`);
    return false;
  }

  try {
    const status = await databaseSchemaService.initializeSchema();
    console.log(`[SQL] Schema initialized: ${status.valid}`);
    console.log(`[SQL] Tables (${status.tables.length}): ${status.tables.join(', ')}`);
    console.log(`[SQL] Foreign keys (${status.foreignKeys.length}): ${status.foreignKeys.join(', ')}`);
    console.log(`[SQL] Indexes (${status.indexes.length}): ${status.indexes.join(', ')}`);
    console.log(`[SQL] Check constraints (${status.checks.length}): ${status.checks.map((item) => item.name).join(', ')}`);
    console.log(`[SQL] Tables empty: ${status.empty}`);
    return status.valid;
  } catch (error) {
    console.error(`[SQL] ${error.code || 'SQL_SCHEMA_ERROR'} : ${error.message}`);
    return false;
  } finally {
    try {
      await databaseService.close();
    } catch (error) {
      console.error(`[SQL] ${error.code || 'SQL_CLOSE_FAILED'} : ${error.message}`);
    }
  }
}

async function runSqlSettingsDiagnostic() {
  const projectKey = String(process.env.JIRA_PROJECT_KEY || 'SCRUM').trim().toUpperCase();
  const previousMode = process.env.USE_MOCK_DATA;
  process.env.USE_MOCK_DATA = 'false';

  try {
    const historyBefore = await kpiSettingsRepository.getSettingsHistory(projectKey);
    if (historyBefore.length !== 0) {
      console.error(`[SQL Settings] TEST_REQUIRES_EMPTY_TABLE : ${historyBefore.length} version(s) existe(nt) déjà pour ${projectKey}.`);
      return false;
    }

    const initial = await kpiSettingsService.getKpiSettings(projectKey);
    const initialValues = thresholdRules.toPersistenceValues(initial.settings);
    const defaultValues = thresholdRules.toPersistenceValues(thresholdRules.DEFAULTS);
    const defaultsMatch = JSON.stringify(initialValues) === JSON.stringify(defaultValues);
    console.log(`[SQL Settings] Initial project: ${projectKey}`);
    console.log(`[SQL Settings] Initial version: ${initial.versionId}`);
    console.log(`[SQL Settings] Initial defaults match: ${defaultsMatch}`);
    console.log(`[SQL Settings] Initial values: ${JSON.stringify(initialValues)}`);

    const changedTarget = Math.min(100, initial.settings.completion.targetAt + 1);
    const modifiedSettings = thresholdRules.merge(initial.settings, {
      completion: { targetAt: changedTarget },
    });
    const saved = await kpiSettingsService.saveKpiSettings(projectKey, modifiedSettings);
    const reloaded = await kpiSettingsService.getKpiSettings(projectKey);
    const history = await kpiSettingsRepository.getSettingsHistory(projectKey);
    const activeRows = history.filter((record) => record.isActive);
    const inactiveRows = history.filter((record) => !record.isActive);

    process.env.USE_MOCK_DATA = 'true';
    const mockResult = await kpiSettingsService.getKpiSettings(projectKey);
    process.env.USE_MOCK_DATA = 'false';
    const historyAfterMockCheck = await kpiSettingsRepository.getSettingsHistory(projectKey);

    const versioningValid = history.length === 2
      && activeRows.length === 1
      && inactiveRows.length === 1
      && activeRows[0].id === saved.versionId;
    const reloadValid = reloaded.settings.completion.targetAt === changedTarget;
    const mockIsolationValid = mockResult.mode === 'mock'
      && mockResult.settings === null
      && historyAfterMockCheck.length === history.length;

    console.log(`[SQL Settings] Modified CompletionTargetAt: ${changedTarget}`);
    console.log(`[SQL Settings] Total versions: ${history.length}`);
    console.log(`[SQL Settings] Active versions: ${activeRows.length}`);
    console.log(`[SQL Settings] Inactive versions: ${inactiveRows.length}`);
    console.log(`[SQL Settings] Versioning valid: ${versioningValid}`);
    console.log(`[SQL Settings] Reload valid: ${reloadValid}`);
    console.log(`[SQL Settings] Mock isolation valid: ${mockIsolationValid}`);
    return defaultsMatch && versioningValid && reloadValid && mockIsolationValid;
  } catch (error) {
    console.error(`[SQL Settings] ${error.code || 'KPI_SETTINGS_TEST_FAILED'} : ${error.message}`);
    return false;
  } finally {
    if (previousMode === undefined) delete process.env.USE_MOCK_DATA;
    else process.env.USE_MOCK_DATA = previousMode;
    try {
      await databaseService.close();
    } catch (error) {
      console.error(`[SQL] ${error.code || 'SQL_CLOSE_FAILED'} : ${error.message}`);
    }
  }
}

async function runSnapshotDiagnostic() {
  const previousMode = process.env.USE_MOCK_DATA;
  process.env.USE_MOCK_DATA = 'false';

  try {
    const countsBefore = await snapshotRepository.getSnapshotCount();
    if (countsBefore.sprintSnapshots !== countsBefore.kpiSnapshots) {
      console.error(`[Snapshot] SNAPSHOT_RELATION_INVALID : SprintSnapshots=${countsBefore.sprintSnapshots}, KpiSnapshots=${countsBefore.kpiSnapshots}.`);
      return false;
    }

    const data = await dataProvider.getDashboardData();
    const sprint = data.currentSprint;
    const epic = data.epics.find((item) => item.sprintIds?.map(String).includes(String(sprint.id))) || null;
    const context = Object.freeze({
      projectKey: data.project?.key || data.project?.id,
      epicKey: epic?.key || epic?.id || null,
      sprintIds: Object.freeze([String(sprint.id)]),
      scope: 'Global',
    });

    const firstCapture = await snapshotService.captureSnapshots(context);
    const firstSnapshot = firstCapture.saved[0];
    const countsAfterInsert = await snapshotRepository.getSnapshotCount();
    const duplicateCapture = await snapshotService.captureSnapshots(context);
    const countsAfterDuplicate = await snapshotRepository.getSnapshotCount();

    process.env.USE_MOCK_DATA = 'true';
    const mockCapture = await snapshotService.captureSnapshots(context);
    process.env.USE_MOCK_DATA = 'false';
    const countsAfterMock = await snapshotRepository.getSnapshotCount();

    const expectedCountAfterInsert = countsBefore.sprintSnapshots + (firstSnapshot?.deduplicated ? 0 : 1);
    const relationValid = firstSnapshot
      && countsAfterInsert.sprintSnapshots === expectedCountAfterInsert
      && countsAfterInsert.kpiSnapshots === expectedCountAfterInsert;
    const deduplicationValid = duplicateCapture.deduplicatedCount === 1
      && duplicateCapture.saved[0]?.sprintSnapshotId === firstSnapshot?.sprintSnapshotId
      && countsAfterDuplicate.sprintSnapshots === countsAfterInsert.sprintSnapshots
      && countsAfterDuplicate.kpiSnapshots === countsAfterInsert.kpiSnapshots;
    const mockValid = mockCapture.mode === 'mock'
      && mockCapture.saved.length === 0
      && countsAfterMock.sprintSnapshots === countsAfterDuplicate.sprintSnapshots
      && countsAfterMock.kpiSnapshots === countsAfterDuplicate.kpiSnapshots;

    console.log('[Snapshot] Real snapshot:', JSON.stringify({
      sprintSnapshotId: firstSnapshot?.sprintSnapshotId,
      kpiSettingsId: firstSnapshot?.kpiSettingsId,
      projectKey: firstSnapshot?.projectKey,
      epicKey: firstSnapshot?.epicKey,
      sprintId: firstSnapshot?.sprintId,
      sprintName: firstSnapshot?.sprintName,
      scope: firstSnapshot?.scope,
      capturedAtUtc: firstSnapshot?.capturedAtUtc,
      kpis: firstSnapshot?.kpis,
    }, null, 2));
    console.log(`[Snapshot] Total snapshots: ${countsAfterInsert.sprintSnapshots}`);
    console.log(`[Snapshot] Atomic relation valid: ${relationValid}`);
    console.log(`[Snapshot] Rapid duplicate reused: ${deduplicationValid}`);
    console.log(`[Snapshot] Mock created no snapshot: ${mockValid}`);
    return relationValid && deduplicationValid && mockValid;
  } catch (error) {
    console.error(`[Snapshot] ${error.code || 'SNAPSHOT_TEST_FAILED'} : ${error.message}`);
    return false;
  } finally {
    if (previousMode === undefined) delete process.env.USE_MOCK_DATA;
    else process.env.USE_MOCK_DATA = previousMode;
    try {
      await databaseService.close();
    } catch (error) {
      console.error(`[SQL] ${error.code || 'SQL_CLOSE_FAILED'} : ${error.message}`);
    }
  }
}

async function removeHistoryDiagnosticRows() {
  const connection = await databaseService.connect();
  await connection.request().query(`
    DELETE metrics
    FROM dbo.KpiSnapshots AS metrics
    INNER JOIN dbo.SprintSnapshots AS snapshots
      ON snapshots.SprintSnapshotId = metrics.SprintSnapshotId
    WHERE snapshots.ProjectKey = '__HISTORY_TEST__';

    DELETE FROM dbo.SprintSnapshots
    WHERE ProjectKey = '__HISTORY_TEST__';
  `);
}

async function runHistoryDiagnostic() {
  const previousMode = process.env.USE_MOCK_DATA;
  process.env.USE_MOCK_DATA = 'false';

  const testContext = Object.freeze({
    kpiSettingsId: null,
    projectKey: '__HISTORY_TEST__',
    projectName: 'Diagnostic temporaire',
    epicKey: 'HISTORY-EPIC-A',
    sprintId: 'HISTORY-SPRINT-1',
    sprintName: 'Diagnostic historique',
    scope: 'Global',
  });
  const firstKpis = Object.freeze({
    velocity: 4,
    completionRate: 80,
    plannedStoryPoints: 5,
    deliveredStoryPoints: 4,
    remainingStoryPoints: 1,
    ticketsToDo: 0,
    ticketsInProgress: 1,
    ticketsTesting: 0,
    ticketsDone: 4,
    ticketsBlocked: 1,
    totalTickets: 10,
    blockageRate: 10,
    openBugs: 1,
    criticalBugs: 1,
    fixedBugs: 0,
    qualityRate: 90,
    reliabilityRate: 80,
    authoredCommitCount: 3,
    mergeCommitCount: 1,
    pullRequestCount: 1,
    mergedPullRequestCount: 0,
    reviewCount: 1,
    approvalCount: 1,
  });
  const secondKpis = Object.freeze({
    ...firstKpis,
    velocity: 5,
    completionRate: 100,
    deliveredStoryPoints: 5,
    remainingStoryPoints: 0,
    ticketsInProgress: 0,
    ticketsDone: 5,
    ticketsBlocked: 0,
    blockageRate: 0,
    openBugs: 0,
    criticalBugs: 0,
    fixedBugs: 1,
    qualityRate: 95,
    reliabilityRate: 92,
    authoredCommitCount: 4,
    mergedPullRequestCount: 1,
    reviewCount: 2,
    approvalCount: null,
  });

  try {
    await removeHistoryDiagnosticRows();
    const data = await dataProvider.getDashboardData();
    const activeSettings = await kpiSettingsRepository.getActiveSettings(data.project?.key || data.project?.id);
    if (!activeSettings) throw new Error('Aucun paramètre KPI actif n’est disponible pour le diagnostic.');
    const context = Object.freeze({ ...testContext, kpiSettingsId: activeSettings.id });

    const actualSprint = data.currentSprint;
    const actualEpic = data.epics.find((epic) => epic.sprintIds?.map(String).includes(String(actualSprint.id))) || null;
    const actualHistoryResult = await snapshotService.getSnapshotHistory({
      projectKey: data.project?.key || data.project?.id,
      epicKey: actualEpic?.key || actualEpic?.id || null,
      sprintIds: [String(actualSprint.id)],
      scope: 'Global',
    });

    const first = await snapshotRepository.saveSnapshot(context, firstKpis);
    const second = await snapshotRepository.saveSnapshot(context, secondKpis);
    const latest = await snapshotRepository.getLatestSnapshot(context);
    const previous = await snapshotRepository.getPreviousSnapshot(context, latest.sprintSnapshotId);
    const history = kpiHistoryCalculator.createHistory(latest, previous);

    const web = await snapshotRepository.saveSnapshot({ ...context, scope: 'Web' }, firstKpis);
    const mobile = await snapshotRepository.saveSnapshot({ ...context, scope: 'Mobile' }, firstKpis);
    const otherEpic = await snapshotRepository.saveSnapshot({ ...context, epicKey: 'HISTORY-EPIC-B' }, firstKpis);
    const webPrevious = await snapshotRepository.getPreviousSnapshot({ ...context, scope: 'Web' }, web.sprintSnapshotId);
    const mobilePrevious = await snapshotRepository.getPreviousSnapshot({ ...context, scope: 'Mobile' }, mobile.sprintSnapshotId);
    const wrongEpicPrevious = await snapshotRepository.getPreviousSnapshot(
      { ...context, epicKey: 'HISTORY-EPIC-B' },
      second.sprintSnapshotId,
    );

    process.env.USE_MOCK_DATA = 'true';
    const mockResult = await snapshotService.getSnapshotHistory({});
    process.env.USE_MOCK_DATA = 'false';

    const singleSnapshotHistory = kpiHistoryCalculator.createHistory(web, webPrevious);
    const singleSnapshotValid = singleSnapshotHistory.current?.sprintSnapshotId === web.sprintSnapshotId
      && singleSnapshotHistory.previous === null
      && Object.values(singleSnapshotHistory.deltas).every((value) => value === null);
    const pairValid = latest.sprintSnapshotId === second.sprintSnapshotId
      && previous?.sprintSnapshotId === first.sprintSnapshotId;
    const deltasValid = history.deltas.velocity === 1
      && history.deltas.completionRate === 20
      && history.deltas.blockageRate === -10
      && history.deltas.qualityRate === 5
      && history.deltas.reliabilityRate === 12
      && history.deltas.approvalCount === null;
    const interpretationValid = history.trends.blockageRate === 'improved'
      && history.trends.criticalBugs === 'improved'
      && history.trends.completionRate === 'improved';
    const isolationValid = webPrevious === null
      && mobilePrevious === null
      && wrongEpicPrevious === null
      && otherEpic.sprintSnapshotId !== second.sprintSnapshotId;
    const mockValid = mockResult.mode === 'mock'
      && mockResult.history === null
      && mockResult.histories.length === 0;

    console.log('[History] Actual context:', JSON.stringify({
      currentSnapshotId: actualHistoryResult.history?.current?.sprintSnapshotId || null,
      previous: actualHistoryResult.history?.previous || null,
      deltas: actualHistoryResult.history?.deltas || null,
    }, null, 2));
    console.log('[History] Controlled single snapshot:', JSON.stringify({
      currentSnapshotId: singleSnapshotHistory.current?.sprintSnapshotId || null,
      previous: singleSnapshotHistory.previous,
      deltas: singleSnapshotHistory.deltas,
    }, null, 2));
    console.log('[History] Controlled pair:', JSON.stringify({
      currentSnapshotId: latest.sprintSnapshotId,
      previousSnapshotId: previous?.sprintSnapshotId || null,
      deltas: history.deltas,
      trends: history.trends,
    }, null, 2));
    console.log(`[History] Context isolation valid: ${isolationValid}`);
    console.log(`[History] NULL handling valid: ${history.deltas.approvalCount === null}`);
    console.log(`[History] Mock uses no SQL history: ${mockValid}`);
    return Boolean(singleSnapshotValid && pairValid && deltasValid && interpretationValid && isolationValid && mockValid);
  } catch (error) {
    console.error(`[History] ${error.code || 'HISTORY_TEST_FAILED'} : ${error.message}`);
    return false;
  } finally {
    process.env.USE_MOCK_DATA = 'false';
    try {
      await removeHistoryDiagnosticRows();
    } catch (error) {
      console.error(`[History] HISTORY_TEST_CLEANUP_FAILED : ${error.message}`);
    }
    if (previousMode === undefined) delete process.env.USE_MOCK_DATA;
    else process.env.USE_MOCK_DATA = previousMode;
    try {
      await databaseService.close();
    } catch (error) {
      console.error(`[SQL] ${error.code || 'SQL_CLOSE_FAILED'} : ${error.message}`);
    }
  }
}

async function runAuthDiagnostic() {
  const suffix = crypto.randomBytes(8).toString('hex');
  const activeUsername = `auth-active-${suffix}`;
  const inactiveUsername = `auth-inactive-${suffix}`;
  const password = crypto.randomBytes(24).toString('base64url');
  const wrongPassword = crypto.randomBytes(24).toString('base64url');

  try {
    await databaseSchemaService.initializeSchema();
    await authService.createAdmin({
      username: activeUsername,
      password,
      displayName: 'Diagnostic actif',
    });
    await authService.createAdmin({
      username: inactiveUsername,
      password,
      displayName: 'Diagnostic inactif',
    }, { isActive: false });

    let unknownRejected = false;
    let wrongPasswordRejected = false;
    let inactiveRejected = false;
    try {
      await authService.login({ username: `unknown-${suffix}`, password });
    } catch (error) {
      unknownRejected = error.code === 'AUTH_INVALID_CREDENTIALS';
    }
    try {
      await authService.login({ username: activeUsername, password: wrongPassword });
    } catch (error) {
      wrongPasswordRejected = error.code === 'AUTH_INVALID_CREDENTIALS';
    }
    try {
      await authService.login({ username: inactiveUsername, password });
    } catch (error) {
      inactiveRejected = error.code === 'AUTH_ACCOUNT_INACTIVE';
    }

    const beforeLogin = await adminUserRepository.findByUsername(activeUsername);
    const hashValid = beforeLogin.passwordHash !== password
      && bcrypt.getRounds(beforeLogin.passwordHash) === 12;
    const loggedIn = await authService.login({ username: activeUsername, password });
    const current = await authService.getCurrentUser();
    const afterLogin = await adminUserRepository.findByUsername(activeUsername);
    const publicKeys = Object.keys(current || {}).sort();
    const publicDataSafe = JSON.stringify(publicKeys) === JSON.stringify(['displayName', 'id', 'username']);
    const loginUpdated = !beforeLogin.lastLoginAtUtc && Boolean(afterLogin.lastLoginAtUtc);
    const sessionValid = loggedIn.id === current.id && publicDataSafe;
    authService.clearMemorySession();
    const nonPersistentLoginValid = await authService.getCurrentUser() === null;
    await authService.logout();

    const rememberedLogin = await authService.login({ username: activeUsername, password, rememberMe: true });
    const token = await rememberSessionStore.readToken();
    const tokenHash = crypto.createHash('sha256').update(token).digest();
    const encryptedSessionPath = path.join(app.getPath('userData'), 'auth', 'remembered-session.bin');
    const encryptedSession = await fs.promises.readFile(encryptedSessionPath);
    const encryptedOnly = !encryptedSession.includes(Buffer.from(password))
      && !encryptedSession.includes(Buffer.from(token));
    authService.clearMemorySession();
    const restored = await authService.getCurrentUser();
    const restorationValid = restored?.id === rememberedLogin.id;
    await authService.logout();
    const logoutValid = await authService.getCurrentUser() === null
      && await rememberSessionStore.readToken() === null
      && await adminRememberSessionRepository.findActiveUser(tokenHash) === null;

    let invalidRememberRejected = false;
    try {
      await authService.login({ username: activeUsername, password: wrongPassword, rememberMe: true });
    } catch (error) {
      invalidRememberRejected = error.code === 'AUTH_INVALID_CREDENTIALS';
    }
    const invalidRememberClean = invalidRememberRejected && await rememberSessionStore.readToken() === null;

    await fs.promises.mkdir(path.dirname(encryptedSessionPath), { recursive: true });
    await fs.promises.writeFile(encryptedSessionPath, Buffer.from('invalid session'));
    authService.clearMemorySession();
    const corruptSessionSafe = await authService.getCurrentUser() === null
      && await rememberSessionStore.readToken() === null;

    console.log(`[Auth] Unknown username rejected: ${unknownRejected}`);
    console.log(`[Auth] Wrong password rejected: ${wrongPasswordRejected}`);
    console.log(`[Auth] Inactive user rejected: ${inactiveRejected}`);
    console.log(`[Auth] Valid login accepted: ${Boolean(loggedIn)}`);
    console.log(`[Auth] Password hashed with bcrypt cost 12: ${hashValid}`);
    console.log(`[Auth] LastLoginAtUtc updated: ${loginUpdated}`);
    console.log(`[Auth] Public session data only: ${publicDataSafe}`);
    console.log(`[Auth] Session available: ${sessionValid}`);
    console.log(`[Auth] Non-persistent login resets on restart: ${nonPersistentLoginValid}`);
    console.log(`[Auth] Remembered login restored after memory reset: ${restorationValid}`);
    console.log(`[Auth] Local session is encrypted: ${encryptedOnly}`);
    console.log(`[Auth] Logout cleared session: ${logoutValid}`);
    console.log(`[Auth] Invalid remembered login rejected: ${invalidRememberClean}`);
    console.log(`[Auth] Corrupt remembered session rejected: ${corruptSessionSafe}`);

    return unknownRejected
      && wrongPasswordRejected
      && inactiveRejected
      && hashValid
      && loginUpdated
      && sessionValid
      && nonPersistentLoginValid
      && restorationValid
      && encryptedOnly
      && logoutValid
      && invalidRememberClean
      && corruptSessionSafe;
  } catch (error) {
    console.error(`[Auth] ${error.code || 'AUTH_TEST_FAILED'} : ${error.message}`);
    return false;
  } finally {
    await authService.logout().catch(() => {});
    await adminUserRepository.deleteUsersByNames([activeUsername, inactiveUsername]).catch((error) => {
      console.error(`[Auth] AUTH_TEST_CLEANUP_FAILED : ${error.message}`);
    });
    await databaseService.close().catch(() => {});
    if (authDiagnosticUserData) {
      await fs.promises.rm(authDiagnosticUserData, { recursive: true, force: true }).catch(() => {});
    }
  }
}

app.whenReady().then(async () => {
  if (shouldTestBurndown || shouldTestAuth || shouldTestHistory || shouldTestSnapshot || shouldTestSqlSettings || shouldInitSql || shouldTestSql || shouldTestJiraGithub || shouldTestJira || shouldTestGitHub) {
    const success = shouldTestBurndown
      ? await runBurndownDiagnostic()
      : shouldTestAuth
      ? await runAuthDiagnostic()
      : shouldTestHistory
      ? await runHistoryDiagnostic()
      : shouldTestSnapshot
        ? await runSnapshotDiagnostic()
      : shouldTestSqlSettings
        ? await runSqlSettingsDiagnostic()
      : shouldInitSql
        ? await runSqlSchemaInitialization()
        : shouldTestSql
          ? await runSqlDiagnostic()
          : shouldTestJiraGithub
            ? await runJiraGithubDiagnostic()
            : shouldTestGitHub
              ? await runGitHubDiagnostic()
              : await runJiraDiagnostic();
    app.exit(success ? 0 : 1);
    return;
  }

  if (process.platform === 'win32') {
    app.setAppUserModelId('com.comanddev.kpidashboard');
  }
  if (process.platform === 'darwin') {
    app.dock.setIcon(appIconPath);
  }

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  authService.clearMemorySession();
});
