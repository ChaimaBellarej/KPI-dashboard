const assert = require('assert/strict');
const {
  extractJiraKey: extractContractJiraKey,
  normalizeBranch,
  normalizeCommit,
  normalizePullRequest,
} = require('../services/githubDataContract');
const {
  extractJiraKey,
  linkJiraAndGitHub,
} = require('../services/jiraGithubLinkService');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const { parseUserMappings } = require('../config/jiraGithubConfig');
const fakeDataService = require('../../services/fakeDataService');
const kpiCalculator = require('../../shared/kpiCalculator');

function ticket(key, assignee, assigneeId) {
  return Object.freeze({
    key,
    summary: key,
    status: 'Done',
    rawStatus: 'Done',
    assignee,
    assigneeId,
    reporter: null,
    storyPoints: 3,
    priority: 'Medium',
    scope: 'web',
    type: 'Task',
    isEpic: false,
    epic: 'SCRUM-E1',
    sprint: 'Sprint 1',
    sprintIds: Object.freeze(['1']),
    sprints: Object.freeze([]),
    labels: Object.freeze(['web']),
    createdAt: null,
    updatedAt: null,
    resolvedAt: null,
    description: '',
  });
}

function jiraProjectData(tickets) {
  return Object.freeze({
    project: Object.freeze({ key: 'SCRUM', name: 'Test' }),
    epics: Object.freeze([Object.freeze({
      key: 'SCRUM-E1', summary: 'Epic', rawStatus: 'En cours', status: 'In Progress',
      description: '', assignee: 'Responsable',
    })]),
    sprints: Object.freeze([Object.freeze({
      id: '1', name: 'Sprint 1', state: 'active', startDate: '2099-01-01', endDate: '2099-01-14',
    })]),
    tickets: Object.freeze(tickets),
  });
}

async function run() {
  assert.equal(extractContractJiraKey('SCRUM', 'fix SCRUM-12 now'), 'SCRUM-12');
  assert.equal(extractContractJiraKey('DEV', 'fix DEV-42 now'), 'DEV-42');
  assert.equal(extractContractJiraKey('DEV', 'fix SCRUM-12 now'), null);
  assert.equal(extractJiraKey('DEV.X', 'feature/DEV.X-7-safe'), 'DEV.X-7');
  assert.equal(extractJiraKey('DEV.X', 'feature/DEVAX-7-wrong'), null);

  assert.equal(normalizeCommit({ commit: { message: 'DEV-42 commit' } }, 'DEV').jiraKey, 'DEV-42');
  assert.equal(normalizeBranch({ name: 'feature/DEV-42-branch' }, 'DEV').jiraKey, 'DEV-42');
  assert.equal(normalizePullRequest({
    number: 42, title: 'No key', head: { ref: 'feature/DEV-42-pr' }, base: { ref: 'main' },
  }, [], 'DEV').jiraKey, 'DEV-42');

  const tickets = [
    ticket('SCRUM-12', 'Alice Jira', 'jira-alice'),
    ticket('SCRUM-13', 'bobgh', 'jira-bob'),
  ];
  const commits = [
    { sha: 'c1', message: 'SCRUM-12 implement feature', author: 'alicegh', authorLogin: 'alicegh', isMergeCommit: false },
    { sha: 'c1', message: 'SCRUM-12 implement feature', author: 'alicegh', authorLogin: 'alicegh', isMergeCommit: false },
    { sha: 'c2', message: 'SCRUM-999 missing ticket', author: 'alicegh', authorLogin: 'alicegh', isMergeCommit: false },
    { sha: 'c3', message: 'Maintenance without Jira key', author: 'bobgh', authorLogin: 'bobgh', isMergeCommit: false },
    { sha: 'c4', message: 'DEV-42 other project', author: 'bobgh', authorLogin: 'bobgh', isMergeCommit: false },
    { sha: 'c5', message: 'SCRUM-999 reference then SCRUM-13 valid', author: 'bobgh', authorLogin: 'bobgh', isMergeCommit: false },
    { sha: 'c6', message: 'SCRUM-12 and SCRUM-13 ambiguous', author: 'alicegh', authorLogin: 'alicegh', isMergeCommit: false },
  ];
  const branches = [
    { name: 'feature/SCRUM-12-linked', sha: 'b1' },
    { name: 'feature/SCRUM-999-missing', sha: 'b2' },
    { name: 'maintenance/no-key', sha: 'b3' },
  ];
  const pullRequests = [
    {
      number: 1, title: 'SCRUM-12 pull request', sourceBranch: 'feature/no-key', author: 'alicegh', authorLogin: 'alicegh',
      merged: true, state: 'closed', reviews: [{ id: 'r1', author: 'reviewer', authorLogin: 'reviewer', state: 'APPROVED' }],
    },
    {
      number: 2, title: 'No key in title', sourceBranch: 'feature/SCRUM-13-from-branch', author: 'bobgh', authorLogin: 'bobgh',
      merged: false, state: 'open', reviews: [],
    },
    {
      number: 3, title: 'SCRUM-999 missing ticket', sourceBranch: 'feature/missing', author: 'alicegh', authorLogin: 'alicegh',
      merged: false, state: 'open', reviews: [],
    },
  ];
  const userMappings = parseUserMappings(JSON.stringify({
    'jira-alice': 'alicegh',
    'jira-bob': 'github-login-not-observed',
  }));
  const linked = linkJiraAndGitHub({
    projectKey: 'SCRUM', tickets, branches, commits, pullRequests, userMappings,
  });

  const scrum12 = linked.tickets.find((item) => item.key === 'SCRUM-12');
  const scrum13 = linked.tickets.find((item) => item.key === 'SCRUM-13');
  assert.equal(scrum12.github.commitCount, 1, 'Un commit dupliqué ne doit être compté qu’une fois.');
  assert.equal(scrum12.github.pullRequestCount, 1);
  assert.equal(scrum12.github.branchCount, 1);
  assert.equal(scrum12.github.reviewCount, 1);
  assert.equal(scrum12.github.matchedGitHubUser, 'alicegh');
  assert.equal(scrum13.github.pullRequestCount, 1, 'La branche source de la PR doit être analysée.');
  assert.equal(scrum13.github.commitCount, 1, 'Une clé chargée doit être retenue même après une référence inconnue.');
  assert.equal(scrum13.github.matchedGitHubUser, null, 'Un displayName ressemblant au login ne suffit pas.');
  assert.equal(linked.unlinkedGithub.commitCount, 4, 'Une activité ambiguë ne doit pas être comptée sur deux tickets.');
  assert.equal(linked.unlinkedGithub.branchCount, 2);
  assert.equal(linked.unlinkedGithub.pullRequestCount, 1);
  assert.equal(linked.metadata.associationRule, 'configured-project-key-and-loaded-ticket');

  const devLinked = linkJiraAndGitHub({
    projectKey: 'DEV',
    tickets: [{ ...ticket('DEV-42', 'Dev User', 'jira-dev'), epic: 'DEV-E1' }],
    commits: [
      { sha: 'd1', message: 'DEV-42 valid', author: 'dev-login', authorLogin: 'dev-login' },
      { sha: 'd2', message: 'SCRUM-12 wrong project', author: 'dev-login', authorLogin: 'dev-login' },
    ],
  });
  assert.equal(devLinked.tickets[0].github.commitCount, 1);
  assert.equal(devLinked.unlinkedGithub.commitCount, 1);

  const displayNameOnly = linkJiraAndGitHub({
    projectKey: 'DEV',
    tickets: [{ ...ticket('DEV-42', 'Display Only', 'jira-display'), epic: 'DEV-E1' }],
    commits: [{ sha: 'd3', message: 'DEV-42 valid', author: 'display-only', authorLogin: null }],
    userMappings: { 'jira-display': 'display-only' },
  });
  assert.equal(
    displayNameOnly.tickets[0].github.matchedGitHubUser,
    null,
    'Un nom d’auteur sans login GitHub vérifié ne doit pas valider le mapping.',
  );

  const dashboard = toDashboardData(
    jiraProjectData(linked.tickets),
    Object.freeze({
      repository: Object.freeze({ fullName: 'test/repository' }),
      branches: Object.freeze(branches),
      commits: Object.freeze(commits),
      pullRequests: Object.freeze(pullRequests),
      stats: Object.freeze({}),
    }),
    linked,
  );
  const alice = dashboard.developers.find((developer) => developer.jiraAccountId === 'jira-alice');
  const bob = dashboard.developers.find((developer) => developer.jiraAccountId === 'jira-bob');
  assert.equal(alice.name, 'Alice Jira');
  assert.equal(alice.username, 'alicegh');
  assert.equal(alice.authoredCommits, 1);
  assert.equal(bob.name, 'bobgh');
  assert.equal(bob.username, null);
  assert.equal(bob.pullRequests, null, 'Sans mapping vérifié, la métrique individuelle doit être indisponible.');
  assert.equal(dashboard.pullRequests.length, 2, 'Seules les PR liées à un ticket chargé alimentent le dashboard.');
  assert.equal(dashboard.githubActivity.unlinked.pullRequestCount, 1);

  global.window = global;
  global.localStorage = Object.freeze({ getItem: () => null, setItem: () => {}, removeItem: () => {} });
  global.window.KpiCalculator = kpiCalculator;
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  try {
    const teamMetrics = await server.ssrLoadModule('/services/teamMetrics.js');
    const members = teamMetrics.buildTeamMembers(dashboard, Object.freeze({
      epicId: 'SCRUM-E1', sprintIds: Object.freeze(['1']), scope: 'All',
    }));
    const aliceMember = members.find((member) => member.name === 'Alice Jira');
    const bobMember = members.find((member) => member.name === 'bobgh');
    assert.equal(aliceMember.authoredCommits, 1);
    assert.equal(aliceMember.pullRequests, 1);
    assert.equal(bobMember.jiraAssignedTickets, 1);
    assert.equal(bobMember.pullRequests, null, 'La page Équipe doit afficher la métrique comme indisponible.');
  } finally {
    await server.close();
  }

  const beforeLinkKpis = kpiCalculator.calculateSprint(
    { id: '1' },
    tickets.map((item) => ({ ...item, points: item.storyPoints, sprintIds: ['1'], platform: 'Web' })),
    [],
    'All',
  );
  const afterLinkKpis = kpiCalculator.calculateSprint(
    { id: '1' },
    linked.tickets.map((item) => ({ ...item, points: item.storyPoints, sprintIds: ['1'], platform: 'Web' })),
    [],
    'All',
  );
  assert.deepEqual(afterLinkKpis, beforeLinkKpis, 'L’association GitHub ne doit pas modifier les KPI Jira.');

  const mock = fakeDataService.getDashboardData();
  assert.equal(mock.source, 'mock');
  assert.equal(mock.tickets[0].github, undefined, 'Le contrat Mock ne doit pas être modifié.');

  console.log('Jira/GitHub association diagnostic: OK');
}

run().catch((error) => {
  console.error('Jira/GitHub association diagnostic: FAILED');
  console.error(error?.stack || error?.message || error);
  process.exitCode = 1;
});
