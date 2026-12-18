const DAY_MS = 24 * 60 * 60 * 1000;

function number(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function finiteNumberOrNull(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : null;
}

function summarizeStoryPoints(tickets) {
  const values = tickets.map((ticket) => finiteNumberOrNull(ticket.points ?? ticket.storyPoints));
  const knownTicketCount = values.filter((value) => value !== null).length;
  const missingTicketCount = values.length - knownTicketCount;
  const complete = missingTicketCount === 0;
  const status = complete ? 'complete' : knownTicketCount ? 'partial' : 'unavailable';
  const plannedPoints = complete ? values.reduce((total, value) => total + value, 0) : null;
  const deliveredPoints = complete
    ? tickets.reduce((total, ticket, index) => total + (ticket.status === 'Done' ? values[index] : 0), 0)
    : null;
  return Object.freeze({
    status,
    complete,
    knownTicketCount,
    missingTicketCount,
    plannedPoints,
    deliveredPoints,
  });
}

function unique(values) {
  return [...new Set(values.filter((value) => value !== null && value !== undefined && value !== ''))];
}

function escapeHtml(value) {
  if (value === null || value === undefined) return null;
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toPlatform(scope) {
  if (scope === 'web') return 'Web';
  if (scope === 'mobile') return 'Mobile';
  return null;
}

function toGitHubBranch(branch = {}) {
  return Object.freeze({
    name: escapeHtml(branch.name),
    sha: branch.sha || null,
    protected: branch.protected === true,
    jiraKey: branch.jiraKey || null,
  });
}

function toGitHubCommit(commit = {}) {
  return Object.freeze({
    sha: commit.sha || null,
    message: escapeHtml(commit.message) || '',
    author: escapeHtml(commit.author) || 'Auteur inconnu',
    authorLogin: escapeHtml(commit.authorLogin),
    date: commit.date || null,
    url: commit.url || null,
    jiraKey: commit.jiraKey || null,
    isMergeCommit: commit.isMergeCommit === true,
  });
}

function toGitHubReview(review = {}) {
  return Object.freeze({
    id: review.id ?? null,
    author: escapeHtml(review.author) || 'Auteur inconnu',
    authorLogin: escapeHtml(review.authorLogin),
    state: review.state || null,
    submittedAt: review.submittedAt || null,
    commitSha: review.commitSha || null,
    pullRequestNumber: review.pullRequestNumber ?? null,
    jiraKey: review.jiraKey || null,
  });
}

function toGitHubPullRequest(pullRequest = {}) {
  const reviews = (pullRequest.reviews || []).map(toGitHubReview);
  const firstReviewAt = reviews
    .map((review) => review.submittedAt)
    .filter(Boolean)
    .sort()[0] || null;
  const createdAt = pullRequest.createdAt ? new Date(pullRequest.createdAt) : null;
  const reviewedAt = firstReviewAt ? new Date(firstReviewAt) : null;
  const firstReviewHours = createdAt && reviewedAt
    && !Number.isNaN(createdAt.getTime()) && !Number.isNaN(reviewedAt.getTime())
    ? Math.max(0, Math.round(((reviewedAt.getTime() - createdAt.getTime()) / 3600000) * 10) / 10)
    : null;

  return Object.freeze({
    id: pullRequest.number,
    number: pullRequest.number,
    title: escapeHtml(pullRequest.title) || '',
    author: escapeHtml(pullRequest.author) || 'Auteur inconnu',
    authorLogin: escapeHtml(pullRequest.authorLogin),
    status: pullRequest.merged ? 'Merged' : pullRequest.state === 'open' ? 'Open' : 'Closed',
    state: pullRequest.state || null,
    merged: pullRequest.merged === true,
    draft: pullRequest.draft === true,
    createdAt: pullRequest.createdAt || null,
    updatedAt: pullRequest.updatedAt || null,
    closedAt: pullRequest.closedAt || null,
    mergedAt: pullRequest.mergedAt || null,
    sourceBranch: escapeHtml(pullRequest.sourceBranch),
    targetBranch: escapeHtml(pullRequest.targetBranch),
    reviewers: Object.freeze((pullRequest.reviewers || []).map(escapeHtml)),
    approvals: Object.freeze((pullRequest.approvals || []).map(escapeHtml)),
    reviews: Object.freeze(reviews),
    approvalCount: number(pullRequest.approvalCount),
    firstReviewHours,
    checks: null,
    jiraKey: pullRequest.jiraKey || null,
    url: pullRequest.url || null,
  });
}

function toGitHubActivity(activity = {}) {
  const branches = (activity.branches || []).map(toGitHubBranch);
  const commits = (activity.commits || []).map(toGitHubCommit);
  const authoredCommits = commits.filter((commit) => !commit.isMergeCommit);
  const mergeCommits = commits.filter((commit) => commit.isMergeCommit);
  const pullRequests = (activity.pullRequests || []).map(toGitHubPullRequest);
  const reviews = (activity.reviews || []).map(toGitHubReview);
  return Object.freeze({
    branches: Object.freeze(branches),
    commits: Object.freeze(commits),
    authoredCommits: Object.freeze(authoredCommits),
    mergeCommits: Object.freeze(mergeCommits),
    pullRequests: Object.freeze(pullRequests),
    reviews: Object.freeze(reviews),
    branchCount: branches.length,
    commitCount: commits.length,
    authoredCommitCount: authoredCommits.length,
    mergeCommitCount: mergeCommits.length,
    pullRequestCount: pullRequests.length,
    mergedPullRequestCount: pullRequests.filter((pullRequest) => pullRequest.merged).length,
    reviewCount: reviews.length,
    approvalCount: reviews.filter((review) => review.state === 'APPROVED').length,
    reviewers: Object.freeze((activity.reviewers || []).map(escapeHtml)),
    approvers: Object.freeze((activity.approvers || []).map(escapeHtml)),
    primaryAuthor: escapeHtml(activity.primaryAuthor),
    matchedGitHubUser: escapeHtml(activity.matchedGitHubUser),
  });
}

function toTicket(issue) {
  const sprintIds = unique((issue.sprintIds || []).map(String));
  return Object.freeze({
    id: issue.key,
    key: issue.key,
    title: escapeHtml(issue.summary) || '',
    summary: escapeHtml(issue.summary) || '',
    platform: toPlatform(issue.scope),
    scope: issue.scope,
    type: escapeHtml(issue.type),
    status: issue.status,
    rawStatus: escapeHtml(issue.rawStatus),
    priority: escapeHtml(issue.priority),
    points: finiteNumberOrNull(issue.storyPoints),
    storyPoints: finiteNumberOrNull(issue.storyPoints),
    assignee: escapeHtml(issue.assignee) || 'Non assigné',
    assigneeId: issue.assigneeId || null,
    reporter: escapeHtml(issue.reporter),
    labels: (issue.labels || []).map(escapeHtml),
    epicId: issue.epic || null,
    epic: issue.epic || null,
    sprint: escapeHtml(issue.sprint),
    sprintId: sprintIds.at(-1) || null,
    sprintIds,
    createdAt: issue.createdAt || null,
    updatedAt: issue.updatedAt || null,
    resolvedAt: issue.resolvedAt || null,
    description: escapeHtml(issue.description) || '',
    github: toGitHubActivity(issue.github),
  });
}

function countStatuses(tickets) {
  return Object.freeze({
    toDo: tickets.filter((ticket) => ticket.status === 'To Do').length,
    inProgress: tickets.filter((ticket) => ticket.status === 'In Progress').length,
    testing: tickets.filter((ticket) => ticket.status === 'Testing').length,
    done: tickets.filter((ticket) => ticket.status === 'Done').length,
    blocked: tickets.filter((ticket) => ticket.status === 'Blocked').length,
  });
}

function createPlatformSummary(tickets, bugs, platform) {
  const platformTickets = tickets.filter((ticket) => ticket.platform === platform);
  const platformBugs = bugs.filter((bug) => bug.platform === platform);
  const points = summarizeStoryPoints(platformTickets);
  return Object.freeze({
    plannedPoints: points.plannedPoints,
    deliveredPoints: points.deliveredPoints,
    storyPointsStatus: points.status,
    ticketsWithStoryPoints: points.knownTicketCount,
    ticketsMissingStoryPoints: points.missingTicketCount,
    tickets: countStatuses(platformTickets),
    openBugs: platformBugs.filter((bug) => bug.status !== 'Closed').length,
    fixedBugs: platformBugs.filter((bug) => bug.status === 'Closed').length,
    criticalBugs: platformBugs.some((bug) => bug.status !== 'Closed' && !bug.severity)
      ? null
      : platformBugs.filter((bug) => bug.status !== 'Closed' && bug.severity === 'Critical').length,
  });
}

function createBug(ticket) {
  const createdAt = ticket.createdAt ? new Date(ticket.createdAt) : null;
  const ageDays = createdAt && !Number.isNaN(createdAt.getTime())
    ? Math.max(0, Math.floor((Date.now() - createdAt.getTime()) / DAY_MS))
    : null;
  return Object.freeze({
    id: ticket.id,
    title: ticket.title,
    platform: ticket.platform,
    source: 'jira',
    priority: ticket.priority,
    severity: null,
    // Open/Closed is the lifecycle used by the calculators; retain the Jira status separately.
    rawStatus: ticket.rawStatus,
    jiraStatus: ticket.rawStatus || ticket.status,
    status: ticket.status === 'Done' ? 'Closed' : 'Open',
    assignee: ticket.assignee,
    reporter: ticket.reporter,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    ageDays,
    impact: null,
    environment: null,
    linkedTicket: null,
    targetDays: null,
    description: ticket.description,
    recommendation: null,
    epicId: ticket.epicId,
    sprintId: ticket.sprintId,
    sprintIds: [...ticket.sprintIds],
  });
}

function createSprint(sprint, tickets, bugs) {
  const sprintId = String(sprint.id);
  const sprintTickets = tickets.filter((ticket) => ticket.sprintIds.includes(sprintId));
  const sprintBugs = bugs.filter((bug) => bug.sprintIds.includes(sprintId));
  const points = summarizeStoryPoints(sprintTickets);
  const statusNames = { active: 'En cours', closed: 'Terminé', future: 'À venir' };

  return Object.freeze({
    id: sprintId,
    name: escapeHtml(sprint.name) || sprintId,
    status: statusNames[String(sprint.state || '').toLowerCase()] || sprint.state || null,
    state: sprint.state || null,
    goal: escapeHtml(sprint.goal) || 'Objectif non renseigné dans Jira.',
    startDate: sprint.startDate || null,
    endDate: sprint.endDate || null,
    completeDate: sprint.completeDate || null,
    boardId: sprint.boardId ?? null,
    plannedPoints: points.plannedPoints,
    deliveredPoints: points.deliveredPoints,
    storyPointsStatus: points.status,
    ticketsWithStoryPoints: points.knownTicketCount,
    ticketsMissingStoryPoints: points.missingTicketCount,
    tickets: countStatuses(sprintTickets),
    openBugs: sprintBugs.filter((bug) => bug.status !== 'Closed').length,
    platforms: Object.freeze({
      Web: createPlatformSummary(sprintTickets, sprintBugs, 'Web'),
      Mobile: createPlatformSummary(sprintTickets, sprintBugs, 'Mobile'),
    }),
    burndown: Object.freeze([]),
  });
}

function calculateDaysRemaining(endDate) {
  const end = endDate ? new Date(endDate) : null;
  if (!end || Number.isNaN(end.getTime())) return null;
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / DAY_MS));
}

function createAssignees(tickets) {
  const assignees = new Map();
  tickets.filter((ticket) => ticket.assigneeId).forEach((ticket) => {
    const current = assignees.get(ticket.assigneeId) || {
      id: ticket.assigneeId,
      name: ticket.assignee,
      ticketIds: [],
      storyPoints: 0,
      storyPointsStatus: 'complete',
      ticketsWithStoryPoints: 0,
      ticketsMissingStoryPoints: 0,
      platforms: [],
    };
    current.ticketIds.push(ticket.id);
    const points = finiteNumberOrNull(ticket.points ?? ticket.storyPoints);
    if (points === null) {
      current.storyPointsStatus = current.ticketsWithStoryPoints ? 'partial' : 'unavailable';
      current.ticketsMissingStoryPoints += 1;
    } else {
      current.storyPoints += points;
      current.ticketsWithStoryPoints += 1;
      if (current.ticketsMissingStoryPoints) current.storyPointsStatus = 'partial';
    }
    if (ticket.platform) current.platforms.push(ticket.platform);
    assignees.set(ticket.assigneeId, current);
  });
  return [...assignees.values()].map((assignee) => Object.freeze({
    ...assignee,
    storyPoints: assignee.storyPointsStatus === 'complete' ? assignee.storyPoints : null,
    ticketIds: Object.freeze(unique(assignee.ticketIds)),
    platforms: Object.freeze(unique(assignee.platforms)),
  }));
}

function sameUser(left, right) {
  return Boolean(left && right) && String(left).toLowerCase() === String(right).toLowerCase();
}

function uniqueBy(items, getKey) {
  const values = new Map();
  items.forEach((item) => {
    const key = getKey(item);
    if (key !== null && key !== undefined && !values.has(String(key))) values.set(String(key), item);
  });
  return [...values.values()];
}

function getInitials(name) {
  const chunks = String(name || '').split(/[^A-Za-z0-9À-ÿ]+/).filter(Boolean);
  if (chunks.length > 1) return chunks.slice(0, 2).map((chunk) => chunk[0]).join('').toUpperCase();
  return String(name || '?').slice(0, 2).toUpperCase();
}

function createDevelopers(tickets, linkedData, githubData) {
  const jiraUsers = new Map();
  tickets.filter((ticket) => ticket.assigneeId).forEach((ticket) => {
    if (!jiraUsers.has(ticket.assigneeId)) {
      jiraUsers.set(ticket.assigneeId, Object.freeze({
        accountId: ticket.assigneeId,
        displayName: ticket.assignee,
        githubLogin: ticket.github?.matchedGitHubUser || null,
      }));
    }
  });
  const ticketsWithGitHub = tickets.filter((ticket) => (
    ticket.github.commitCount || ticket.github.pullRequestCount || ticket.github.reviewCount
  ));

  return [...jiraUsers.values()].map(({ accountId, displayName, githubLogin }) => {
    const assignedTickets = tickets.filter((ticket) => ticket.assigneeId === accountId);
    const completedTickets = assignedTickets.filter((ticket) => ticket.status === 'Done');
    const assignedPointSummary = summarizeStoryPoints(assignedTickets);
    const authoredCommits = uniqueBy(
      ticketsWithGitHub.flatMap((ticket) => ticket.github.authoredCommits)
        .filter((commit) => sameUser(commit.authorLogin, githubLogin)),
      (commit) => commit.sha,
    );
    const mergeCommits = uniqueBy(
      ticketsWithGitHub.flatMap((ticket) => ticket.github.mergeCommits)
        .filter((commit) => sameUser(commit.authorLogin, githubLogin)),
      (commit) => commit.sha,
    );
    const pullRequests = uniqueBy(
      ticketsWithGitHub.flatMap((ticket) => ticket.github.pullRequests)
        .filter((pullRequest) => sameUser(pullRequest.authorLogin, githubLogin)),
      (pullRequest) => pullRequest.number,
    );
    const reviews = uniqueBy(
      ticketsWithGitHub.flatMap((ticket) => ticket.github.reviews)
        .filter((review) => sameUser(review.authorLogin, githubLogin)),
      (review) => review.id,
    );
    const teamPlatforms = unique(assignedTickets.map((ticket) => ticket.platform));

    return Object.freeze({
      id: accountId,
      jiraAccountId: accountId,
      username: githubLogin,
      githubLogin,
      githubAssociationStatus: githubLogin ? 'mapped' : 'unmapped',
      name: displayName,
      initials: getInitials(displayName),
      role: 'Rôle indisponible',
      teamPlatforms: Object.freeze(teamPlatforms),
      capacityPoints: null,
      assignedPoints: assignedPointSummary.plannedPoints,
      deliveredPoints: assignedPointSummary.complete
        ? completedTickets.reduce((total, ticket) => total + finiteNumberOrNull(ticket.points), 0)
        : null,
      storyPointsStatus: assignedPointSummary.status,
      availabilityPercent: null,
      activeTickets: assignedTickets.filter((ticket) => ticket.status !== 'Done').length,
      commits: githubLogin ? authoredCommits.length : null,
      authoredCommits: githubLogin ? authoredCommits.length : null,
      mergeCommits: githubLogin ? mergeCommits.length : null,
      pullRequests: githubLogin ? pullRequests.length : null,
      mergedPullRequests: githubLogin
        ? pullRequests.filter((pullRequest) => pullRequest.merged).length
        : null,
      reviews: githubLogin ? reviews.length : null,
      approvals: githubLogin
        ? reviews.filter((review) => review.state === 'APPROVED').length
        : null,
      codeQuality: null,
      mainRepository: githubData?.repository?.fullName || null,
      skills: Object.freeze([]),
      focus: null,
      joinedAt: null,
      metricsSource: 'jira-github',
    });
  });
}

function createGitHubActivitySummary(githubData, linkedData) {
  const unlinked = linkedData?.unlinkedGithub || {};
  const branches = githubData?.branches || [];
  const commits = githubData?.commits || [];
  const pullRequests = githubData?.pullRequests || [];
  return Object.freeze({
    repository: githubData?.repository || null,
    stats: Object.freeze({
      ...(githubData?.stats || {}),
      linkedBranches: Math.max(0, branches.length - number(unlinked.branchCount)),
      linkedCommits: Math.max(0, commits.length - number(unlinked.commitCount)),
      linkedPullRequests: Math.max(0, pullRequests.length - number(unlinked.pullRequestCount)),
    }),
    unlinked: Object.freeze({
      branches: Object.freeze((unlinked.branches || []).map(toGitHubBranch)),
      commits: Object.freeze((unlinked.commits || []).map(toGitHubCommit)),
      pullRequests: Object.freeze((unlinked.pullRequests || []).map(toGitHubPullRequest)),
      reviews: Object.freeze((unlinked.reviews || []).map(toGitHubReview)),
      branchCount: number(unlinked.branchCount),
      commitCount: number(unlinked.commitCount),
      pullRequestCount: number(unlinked.pullRequestCount),
      reviewCount: number(unlinked.reviewCount),
      totalCount: number(unlinked.totalCount),
    }),
  });
}

function toDashboardData(jiraData, githubData = {}, linkedData = {}) {
  const tickets = jiraData.tickets.map(toTicket);
  const bugs = tickets.filter((ticket) => /bug|anomalie/i.test(String(ticket.type || ''))).map(createBug);
  const sprints = jiraData.sprints.map((sprint) => createSprint(sprint, tickets, bugs));
  const currentSprint = sprints.find((sprint) => sprint.state === 'active') || sprints[0];

  if (!currentSprint) {
    const error = new Error('Aucun sprint Jira ne peut alimenter le dashboard.');
    error.code = 'JIRA_DASHBOARD_SPRINT_MISSING';
    throw error;
  }

  const epics = jiraData.epics.map((epic) => {
    const epicTickets = tickets.filter((ticket) => ticket.epicId === epic.key);
    return Object.freeze({
      id: epic.key,
      key: epic.key,
      // Keep Jira text verbatim: React escapes it at rendering time, not in the data model.
      name: epic.summary || epic.key,
      status: escapeHtml(epic.rawStatus || epic.status),
      objective: escapeHtml(epic.description) || 'Objectif non renseigné dans Jira.',
      owner: escapeHtml(epic.assignee) || 'Non assigné',
      sprintIds: Object.freeze(unique(epicTickets.flatMap((ticket) => ticket.sprintIds))),
    });
  });
  const linkedPullRequests = uniqueBy(
    tickets.flatMap((ticket) => ticket.github.pullRequests || []),
    (pullRequest) => pullRequest.number,
  );

  return Object.freeze({
    source: 'jira',
    sources: Object.freeze({ jira: 'real', github: 'real' }),
    project: jiraData.project,
    epics: Object.freeze(epics),
    sprints: Object.freeze(sprints),
    currentSprint: Object.freeze({
      ...currentSprint,
      plannedStoryPoints: currentSprint.plannedPoints,
      previousVelocity: null,
      daysRemaining: calculateDaysRemaining(currentSprint.endDate),
    }),
    tickets: Object.freeze(tickets),
    assignees: Object.freeze(createAssignees(tickets)),
    bugs: Object.freeze(bugs),
    developers: Object.freeze(createDevelopers(tickets, linkedData, githubData)),
    testers: Object.freeze([]),
    pullRequests: Object.freeze(linkedPullRequests),
    githubActivity: createGitHubActivitySummary(githubData, linkedData),
    teamSprintStats: Object.freeze({}),
    bugTrend: Object.freeze(sprints.map((sprint) => Object.freeze({
      sprint: sprint.name,
      created: bugs.filter((bug) => bug.sprintIds.includes(sprint.id)).length,
      resolved: bugs.filter((bug) => bug.sprintIds.includes(sprint.id) && bug.status === 'Closed').length,
    }))),
    velocityHistory: Object.freeze(sprints.map((sprint) => Object.freeze({ sprint: sprint.name, points: sprint.deliveredPoints }))),
    capabilities: Object.freeze({
      jira: true,
      github: true,
      githubChecks: false,
      sqlServer: false,
      teamCapacity: false,
      teamQuality: false,
      teamRoles: false,
      qaMetrics: false,
      burndownHistory: false,
    }),
  });
}

module.exports = Object.freeze({ toDashboardData });
