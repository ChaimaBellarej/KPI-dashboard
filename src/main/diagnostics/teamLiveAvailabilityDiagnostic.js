const assert = require('assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { linkJiraAndGitHub } = require('../services/jiraGithubLinkService');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const fakeDataService = require('../../services/fakeDataService');
const kpiCalculator = require('../../shared/kpiCalculator');

const thresholds = Object.freeze({
  completion: Object.freeze({ riskBelow: 75, targetAt: 85 }),
  blockage: Object.freeze({ criticalAbove: 8 }),
  load: Object.freeze({ overloadedAbove: 100, highAt: 90, balancedAt: 60 }),
  health: Object.freeze({ stableAt: 85, moderateAt: 70 }),
  reliability: Object.freeze({ stableAt: 85, criticalBelow: 70 }),
  quality: Object.freeze({ targetAt: 95, riskBelow: 85 }),
});

function ticket(key, assignee, assigneeId, storyPoints, status = 'Done', type = 'Task') {
  return Object.freeze({
    key,
    summary: key,
    status,
    rawStatus: status,
    assignee,
    assigneeId,
    reporter: null,
    storyPoints,
    priority: 'Medium',
    scope: 'web',
    type,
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

function createLiveDashboard() {
  const tickets = [
    ticket('SCRUM-1', 'Alice Jira', 'jira-alice', 5),
    ticket('SCRUM-2', 'Bob Jira', 'jira-bob', null, 'In Progress'),
    ticket('SCRUM-3', 'Bob Jira', 'jira-bob', 2, 'Blocked', 'Bug'),
  ];
  const commits = [
    Object.freeze({
      sha: 'alice-commit',
      message: 'SCRUM-1 implementation',
      author: 'alicegh',
      authorLogin: 'alicegh',
      isMergeCommit: false,
    }),
    Object.freeze({
      sha: 'bob-commit',
      message: 'SCRUM-2 implementation',
      author: 'bobgh',
      authorLogin: 'bobgh',
      isMergeCommit: false,
    }),
    Object.freeze({
      sha: 'collective-unlinked',
      message: 'Maintenance without Jira key',
      author: 'maintainer',
      authorLogin: 'maintainer',
      isMergeCommit: false,
    }),
  ];
  const pullRequests = [
    Object.freeze({
      number: 1,
      title: 'SCRUM-1 pull request',
      sourceBranch: 'feature/SCRUM-1',
      author: 'alicegh',
      authorLogin: 'alicegh',
      merged: true,
      state: 'closed',
      reviews: Object.freeze([]),
    }),
    Object.freeze({
      number: 2,
      title: 'SCRUM-2 pull request',
      sourceBranch: 'feature/SCRUM-2',
      author: 'bobgh',
      authorLogin: 'bobgh',
      merged: false,
      state: 'open',
      reviews: Object.freeze([]),
    }),
  ];
  const linked = linkJiraAndGitHub({
    projectKey: 'SCRUM',
    tickets,
    commits,
    pullRequests,
    userMappings: Object.freeze({ 'jira-alice': 'alicegh' }),
  });
  return toDashboardData(Object.freeze({
    project: Object.freeze({ key: 'SCRUM', name: 'Test' }),
    epics: Object.freeze([Object.freeze({
      key: 'SCRUM-E1',
      summary: 'Epic',
      rawStatus: 'En cours',
      status: 'In Progress',
      description: '',
      assignee: 'Responsable',
    })]),
    sprints: Object.freeze([Object.freeze({
      id: '1',
      name: 'Sprint 1',
      state: 'active',
      startDate: '2099-01-01',
      endDate: '2099-01-14',
    })]),
    tickets: Object.freeze(linked.tickets),
  }), Object.freeze({
    repository: Object.freeze({ fullName: 'test/repository' }),
    branches: Object.freeze([]),
    commits: Object.freeze(commits),
    pullRequests: Object.freeze(pullRequests),
    stats: Object.freeze({}),
  }), linked);
}

async function loadRendererModules() {
  global.window = global;
  global.localStorage = Object.freeze({ getItem: () => null, setItem: () => {}, removeItem: () => {} });
  global.window.KpiCalculator = kpiCalculator;
  global.window.KpiThresholdService = Object.freeze({ getThresholds: () => thresholds });
  require('../../services/sprintKpiService');
  require('../../services/performanceKpiService');
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  try {
    const [teamMetrics, filters, summary, card, details] = await Promise.all([
      server.ssrLoadModule('/services/teamMetrics.js'),
      server.ssrLoadModule('/components/team/TeamFilters.jsx'),
      server.ssrLoadModule('/components/team/TeamSummary.jsx'),
      server.ssrLoadModule('/components/team/TeamMemberCard.jsx'),
      server.ssrLoadModule('/components/team/details/TeamMemberDetails.jsx'),
    ]);
    return {
      server,
      teamMetrics,
      TeamFilters: filters.default,
      TeamSummary: summary.default,
      TeamMemberCard: card.default,
      TeamMemberDetails: details.default,
    };
  } catch (error) {
    await server.close();
    throw error;
  }
}

function render(Component, props) {
  return renderToStaticMarkup(React.createElement(Component, props));
}

function renderFilters(renderer, data, context, capabilities) {
  return render(renderer.TeamFilters, {
    data,
    context,
    availableSprints: data.sprints,
    contextActions: Object.freeze({ selectEpic: () => {}, toggleSprint: () => {}, selectScope: () => {} }),
    filters: Object.freeze({ query: '', category: 'all', load: 'all', sort: 'attention' }),
    onFiltersChange: () => {},
    onReset: () => {},
    capabilities,
  });
}

async function run() {
  const renderer = await loadRendererModules();
  try {
    const context = Object.freeze({ epicId: 'SCRUM-E1', sprintIds: Object.freeze(['1']), scope: 'All' });
    const live = createLiveDashboard();
    const liveCapabilities = renderer.teamMetrics.getTeamViewCapabilities(live);
    assert.deepEqual(
      liveCapabilities,
      { live: true, capacity: false, quality: false, qa: false, roles: false, githubCollective: true },
      'Les capacités de la vue Live doivent provenir du contrat réel.',
    );

    const liveMembers = renderer.teamMetrics.buildTeamMembers(live, context);
    assert.equal(liveMembers.length, 2, 'Les deux membres Jira assignés doivent rester visibles.');
    const alice = liveMembers.find((member) => member.name === 'Alice Jira');
    const bob = liveMembers.find((member) => member.name === 'Bob Jira');
    assert.ok(alice && bob);
    assert.equal(alice.role, null);
    assert.equal(alice.capacity, null);
    assert.equal(alice.utilization, null);
    assert.equal(alice.qualityRate, null);
    assert.equal(alice.githubMetricsAvailable, true);
    assert.equal(alice.authoredCommits, 1);
    assert.equal(alice.pullRequests, 1);
    assert.equal(bob.githubMetricsAvailable, false);
    assert.equal(bob.authoredCommits, null);
    assert.equal(bob.pullRequests, null);
    assert.equal(bob.jiraAssignedTickets, 2);
    assert.equal(bob.bugsLinked, 1);
    assert.equal(bob.assignedStoryPoints, null, 'Une couverture Story Points partielle doit rester indisponible.');

    const staleFilters = Object.freeze({ query: '', category: 'qa', load: 'overloaded', sort: 'quality' });
    assert.equal(
      renderer.teamMetrics.filterTeamMembers(liveMembers, staleFilters, liveCapabilities).length,
      2,
      'Les anciens filtres fictifs ne doivent pas masquer les membres Live.',
    );
    assert.deepEqual(
      renderer.teamMetrics.filterTeamMembers(
        liveMembers,
        { query: 'Bob', category: 'all', load: 'all', sort: 'delivery' },
        liveCapabilities,
      ).map((member) => member.name),
      ['Bob Jira'],
    );

    const liveSummary = renderer.teamMetrics.buildTeamSummary(
      liveMembers,
      live,
      renderer.teamMetrics.getScopedTickets(live, context),
      liveCapabilities,
    );
    const liveSummaryHtml = render(renderer.TeamSummary, { summary: liveSummary, capabilities: liveCapabilities });
    assert.doesNotMatch(liveSummaryHtml, /Charge moyenne|\bQA\b/);
    assert.match(liveSummaryHtml, /Membres issus des assignations Jira/);

    const liveFiltersHtml = renderFilters(renderer, live, context, liveCapabilities);
    assert.doesNotMatch(liveFiltersHtml, /Tous les métiers|Toutes les charges|>Charge<|>Qualité</);
    assert.match(liveFiltersHtml, /Rechercher un membre/);

    const aliceCardHtml = render(renderer.TeamMemberCard, {
      member: alice,
      onOpen: () => {},
      capabilities: liveCapabilities,
    });
    const bobCardHtml = render(renderer.TeamMemberCard, {
      member: bob,
      onOpen: () => {},
      capabilities: liveCapabilities,
    });
    assert.doesNotMatch(aliceCardHtml, />Charge<|>Qualité</);
    assert.doesNotMatch(bobCardHtml, />Charge<|>Qualité</);
    assert.match(aliceCardHtml, /Membre Jira/);
    assert.doesNotMatch(aliceCardHtml, /null/);
    assert.doesNotMatch(`${aliceCardHtml}${bobCardHtml}`, /NaN/);

    const aliceDetailsHtml = render(renderer.TeamMemberDetails, {
      member: alice,
      onClose: () => {},
      capabilities: liveCapabilities,
    });
    const bobDetailsHtml = render(renderer.TeamMemberDetails, {
      member: bob,
      onClose: () => {},
      capabilities: liveCapabilities,
    });
    assert.doesNotMatch(aliceDetailsHtml, />Charge<\/small>|>Qualité<\/small>/);
    assert.match(aliceDetailsHtml, /Activité de développement/);
    assert.match(bobDetailsHtml, /Association Jira\/GitHub non configurée pour ce membre/);
    assert.doesNotMatch(bobDetailsHtml, /Activité QA|NaN/);
    assert.equal(live.githubActivity.unlinked.commitCount, 1, 'L’activité GitHub collective non liée doit rester conservée.');

    const mockBefore = JSON.stringify(fakeDataService.getDashboardData());
    const mock = fakeDataService.getDashboardData();
    const mockContext = Object.freeze({
      epicId: 'EPIC-TASK',
      sprintIds: Object.freeze(['SPR-06']),
      scope: 'All',
    });
    const mockCapabilities = renderer.teamMetrics.getTeamViewCapabilities(mock);
    assert.deepEqual(
      mockCapabilities,
      { live: false, capacity: true, quality: true, qa: true, roles: true, githubCollective: false },
    );
    const mockMembers = renderer.teamMetrics.buildTeamMembers(mock, mockContext);
    assert.equal(mockMembers.filter((member) => member.category === 'development').length, 4);
    assert.equal(mockMembers.filter((member) => member.category === 'qa').length, 2);
    const mockSummary = renderer.teamMetrics.buildTeamSummary(
      mockMembers,
      mock,
      renderer.teamMetrics.getScopedTickets(mock, mockContext),
      mockCapabilities,
    );
    const mockSummaryHtml = render(renderer.TeamSummary, { summary: mockSummary, capabilities: mockCapabilities });
    const mockFiltersHtml = renderFilters(renderer, mock, mockContext, mockCapabilities);
    const mockDeveloperHtml = render(renderer.TeamMemberCard, {
      member: mockMembers.find((member) => member.category === 'development'),
      onOpen: () => {},
      capabilities: mockCapabilities,
    });
    const mockQaHtml = render(renderer.TeamMemberDetails, {
      member: mockMembers.find((member) => member.category === 'qa'),
      onClose: () => {},
      capabilities: mockCapabilities,
    });
    assert.match(mockSummaryHtml, /Charge moyenne/);
    assert.match(mockSummaryHtml, /4 développement · 2 QA/);
    assert.match(mockFiltersHtml, /Tous les métiers|Toutes les charges/);
    assert.match(mockDeveloperHtml, />Charge<|>Qualité</);
    assert.match(mockQaHtml, /Activité QA/);
    const page = renderer.teamMetrics.getTeamPageData(mock, mockContext);
    assert.equal(page.capabilities.simulated, true);
    assert.equal(page.members.length, 5);
    assert.equal(page.tickets.length, 13);
    assert.equal(page.members.reduce((sum, m) => sum + m.completedStoryPoints, 0), 31);
    assert.equal(page.members.reduce((sum, m) => sum + m.assignedStoryPoints, 0), 44);
    assert.ok(page.members.every(m => !m.isRealData && m.category === 'member'
      && m.authoredCommits === null && m.utilization === null && m.qualityRate === null));
    const pageDetails = render(renderer.TeamMemberDetails, {
      member: page.members[0], capabilities: page.capabilities, onClose: () => {},
    });
    assert.match(pageDetails, /Fiche individuelle/);
    assert.doesNotMatch(pageDetails, /simul[ée]/i);
    assert.match(pageDetails, /Association Jira\/GitHub non configurée/);
    assert.doesNotMatch(pageDetails, /Activité QA|>Charge<|Qualité du code|NaN/);
    assert.doesNotMatch(renderFilters(renderer, mock, mockContext, page.capabilities), /Tous les métiers|Toutes les charges/);
    const mobile = renderer.teamMetrics.getTeamPageData(mock, { ...mockContext, scope: 'Mobile' });
    assert.equal(mobile.members.length, 3);
    assert.ok(mobile.tickets.every(t => t.platform === 'Mobile'));
    assert.deepEqual(renderer.teamMetrics.getTeamPageData(mock, { ...mockContext, sprintIds: ['absent'] }).members, []);
    assert.equal(JSON.stringify(fakeDataService.getDashboardData()), mockBefore, 'Les données Mock doivent rester intactes.');
  } finally {
    await renderer.server.close();
  }

  console.log('Team Live availability diagnostic: OK');
}

run().catch((error) => {
  console.error('Team Live availability diagnostic: FAILED');
  console.error(error?.stack || error?.message || error);
  process.exitCode = 1;
});
