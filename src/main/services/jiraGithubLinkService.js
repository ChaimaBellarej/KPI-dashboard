function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function inferProjectKey(tickets) {
  for (const ticket of tickets) {
    const match = clean(ticket?.key).match(/^(.+)-\d+$/);
    if (match) return match[1].toUpperCase();
  }
  return null;
}

function createJiraKeyPattern(projectKey) {
  const key = clean(projectKey);
  return key
    ? new RegExp(`(?:^|[^A-Z0-9])(${escapeRegExp(key)}-\\d+)(?![A-Z0-9])`, 'i')
    : null;
}

function extractJiraKey(projectKey, ...values) {
  return extractJiraKeys(projectKey, ...values)[0] || null;
}

function extractJiraKeys(projectKey, ...values) {
  const key = clean(projectKey);
  if (!key) return [];
  const pattern = new RegExp(
    `(?:^|[^A-Z0-9])(${escapeRegExp(key)}-\\d+)(?![A-Z0-9])`,
    'gi',
  );
  const detected = [];
  values.forEach((value) => {
    for (const match of clean(value).matchAll(pattern)) detected.push(match[1].toUpperCase());
  });
  return unique(detected);
}

function normalizeJiraKey(value, projectKey) {
  const key = clean(value).toUpperCase();
  const expectedProjectKey = clean(projectKey).toUpperCase();
  if (!key || !expectedProjectKey) return null;
  return new RegExp(`^${escapeRegExp(expectedProjectKey)}-\\d+$`, 'i').test(key) ? key : null;
}

function unique(values) {
  const seen = new Set();
  return values.filter((value) => {
    if (!value) return false;
    const comparable = String(value).toLowerCase();
    if (seen.has(comparable)) return false;
    seen.add(comparable);
    return true;
  });
}

function findPrimaryAuthor(authoredCommits, pullRequests) {
  const commitAuthors = authoredCommits
    .map((commit) => commit.author)
    .filter((author) => author && author !== 'Auteur inconnu');
  const candidates = commitAuthors.length
    ? commitAuthors
    : pullRequests.map((pullRequest) => pullRequest.author)
      .filter((author) => author && author !== 'Auteur inconnu');
  if (!candidates.length) return null;

  const counts = new Map();
  candidates.forEach((author) => {
    const key = String(author).toLowerCase();
    const current = counts.get(key) || { author, count: 0 };
    current.count += 1;
    counts.set(key, current);
  });

  return [...counts.values()]
    .sort((left, right) => right.count - left.count || left.author.localeCompare(right.author))[0].author;
}

function flattenReviews(pullRequests) {
  return pullRequests.flatMap((pullRequest) => (
    (Array.isArray(pullRequest.reviews) ? pullRequest.reviews : []).map((review) => ({
      ...review,
      pullRequestNumber: pullRequest.number,
      jiraKey: pullRequest.jiraKey,
    }))
  ));
}

function resolveReviews(pullRequests, reviews, projectKey) {
  if (!Array.isArray(reviews) || !reviews.length) return flattenReviews(pullRequests);
  const pullRequestByNumber = new Map(
    pullRequests.map((pullRequest) => [Number(pullRequest.number), pullRequest]),
  );

  return reviews.map((review) => {
    const pullRequest = pullRequestByNumber.get(Number(review.pullRequestNumber));
    return {
      ...review,
      jiraKey: normalizeJiraKey(review.jiraKey, projectKey) || pullRequest?.jiraKey || null,
    };
  });
}

function resolveMappedGitHubUser(accountId, userMappings, githubUsers) {
  if (!accountId) return null;
  const configuredLogin = clean(userMappings?.[accountId]);
  if (!configuredLogin) return null;
  return githubUsers.find((user) => String(user).toLowerCase() === configuredLogin.toLowerCase()) || null;
}

function buildGitHubActivity(branches, commits, pullRequests, reviews, matchedGitHubUser) {
  const mergeCommits = commits.filter((commit) => commit.isMergeCommit === true);
  const authoredCommits = commits.filter((commit) => commit.isMergeCommit !== true);
  const approvals = reviews.filter((review) => String(review.state).toUpperCase() === 'APPROVED');
  const reviewers = unique(reviews.map((review) => review.author));
  const approvers = unique(approvals.map((review) => review.author));

  return Object.freeze({
    branches: Object.freeze([...branches]),
    commits: Object.freeze([...commits]),
    authoredCommits: Object.freeze(authoredCommits),
    mergeCommits: Object.freeze(mergeCommits),
    pullRequests: Object.freeze([...pullRequests]),
    reviews: Object.freeze([...reviews]),
    branchCount: branches.length,
    commitCount: commits.length,
    authoredCommitCount: authoredCommits.length,
    mergeCommitCount: mergeCommits.length,
    pullRequestCount: pullRequests.length,
    mergedPullRequestCount: pullRequests.filter((pullRequest) => pullRequest.merged).length,
    reviewCount: reviews.length,
    approvalCount: approvals.length,
    reviewers: Object.freeze(reviewers),
    approvers: Object.freeze(approvers),
    primaryAuthor: findPrimaryAuthor(authoredCommits, pullRequests),
    matchedGitHubUser,
  });
}

function pushUnique(map, key, item, getIdentity) {
  const items = map.get(key) || [];
  const identity = getIdentity(item);
  if (!items.some((current) => String(getIdentity(current)) === String(identity))) {
    map.set(key, [...items, item]);
  }
}

function resolveActivityJiraKey(projectKey, ticketByKey, ...values) {
  const candidates = extractJiraKeys(projectKey, ...values);
  const loadedCandidates = candidates.filter((candidate) => ticketByKey.has(candidate));
  if (loadedCandidates.length === 1) return loadedCandidates[0];
  if (loadedCandidates.length > 1) return null;
  return candidates[0] || null;
}

function linkJiraAndGitHub({
  projectKey,
  tickets = [],
  branches = [],
  commits = [],
  pullRequests = [],
  reviews = [],
  userMappings = {},
} = {}) {
  const safeTickets = Array.isArray(tickets) ? tickets : [];
  const safeBranches = Array.isArray(branches) ? branches : [];
  const safeCommits = Array.isArray(commits) ? commits : [];
  const safePullRequests = Array.isArray(pullRequests) ? pullRequests : [];
  const effectiveProjectKey = clean(projectKey).toUpperCase() || inferProjectKey(safeTickets);
  const ticketByKey = new Map();
  safeTickets.forEach((ticket) => {
    const key = normalizeJiraKey(ticket?.key, effectiveProjectKey);
    if (key) ticketByKey.set(key, ticket);
  });

  const normalizedBranches = safeBranches.map((branch) => Object.freeze({
    ...branch,
    jiraKey: resolveActivityJiraKey(effectiveProjectKey, ticketByKey, branch.name, branch.jiraKey),
  }));
  const normalizedCommits = safeCommits.map((commit) => Object.freeze({
    ...commit,
    jiraKey: resolveActivityJiraKey(effectiveProjectKey, ticketByKey, commit.message, commit.jiraKey),
  }));
  const normalizedPullRequests = safePullRequests.map((pullRequest) => Object.freeze({
    ...pullRequest,
    jiraKey: resolveActivityJiraKey(
      effectiveProjectKey,
      ticketByKey,
      pullRequest.title,
      pullRequest.sourceBranch,
      pullRequest.jiraKey,
    ),
  }));
  const safeReviews = resolveReviews(normalizedPullRequests, reviews, effectiveProjectKey);
  const githubUsers = unique([
    ...normalizedCommits.map((commit) => commit.authorLogin),
    ...normalizedPullRequests.map((pullRequest) => pullRequest.authorLogin),
    ...safeReviews.map((review) => review.authorLogin),
  ].filter((user) => user && user !== 'Auteur inconnu'));

  const branchesByKey = new Map();
  const commitsByKey = new Map();
  const pullRequestsByKey = new Map();
  const reviewsByKey = new Map();
  const unlinkedBranches = [];
  const unlinkedCommits = [];
  const unlinkedPullRequests = [];
  const unlinkedReviews = [];

  normalizedBranches.forEach((branch) => {
    const key = normalizeJiraKey(branch.jiraKey, effectiveProjectKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedBranches.push(branch);
      return;
    }
    pushUnique(branchesByKey, key, branch, (item) => item.name);
  });

  normalizedCommits.forEach((commit) => {
    const key = normalizeJiraKey(commit.jiraKey, effectiveProjectKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedCommits.push(commit);
      return;
    }
    pushUnique(commitsByKey, key, commit, (item) => item.sha);
  });

  normalizedPullRequests.forEach((pullRequest) => {
    const key = normalizeJiraKey(pullRequest.jiraKey, effectiveProjectKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedPullRequests.push(pullRequest);
      return;
    }
    pushUnique(pullRequestsByKey, key, pullRequest, (item) => item.number);
  });

  safeReviews.forEach((review) => {
    const key = normalizeJiraKey(review.jiraKey, effectiveProjectKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedReviews.push(review);
      return;
    }
    pushUnique(reviewsByKey, key, review, (item) => item.id);
  });

  const userAssociations = unique(safeTickets.map((ticket) => ticket.assigneeId)).map((accountId) => {
    const githubLogin = resolveMappedGitHubUser(accountId, userMappings, githubUsers);
    return Object.freeze({ accountId, githubLogin, mapped: Boolean(githubLogin) });
  });
  const associationByAccountId = new Map(
    userAssociations.map((association) => [association.accountId, association.githubLogin]),
  );

  const enrichedTickets = safeTickets.map((ticket) => {
    const key = normalizeJiraKey(ticket.key, effectiveProjectKey);
    const github = buildGitHubActivity(
      branchesByKey.get(key) || [],
      commitsByKey.get(key) || [],
      pullRequestsByKey.get(key) || [],
      reviewsByKey.get(key) || [],
      associationByAccountId.get(ticket.assigneeId) || null,
    );
    return Object.freeze({ ...ticket, github });
  });

  const unlinkedGithub = Object.freeze({
    branches: Object.freeze(unlinkedBranches),
    commits: Object.freeze(unlinkedCommits),
    pullRequests: Object.freeze(unlinkedPullRequests),
    reviews: Object.freeze(unlinkedReviews),
    branchCount: unlinkedBranches.length,
    commitCount: unlinkedCommits.length,
    pullRequestCount: unlinkedPullRequests.length,
    reviewCount: unlinkedReviews.length,
    totalCount: unlinkedBranches.length + unlinkedCommits.length
      + unlinkedPullRequests.length + unlinkedReviews.length,
  });

  return Object.freeze({
    tickets: Object.freeze(enrichedTickets),
    unlinkedGithub,
    metadata: Object.freeze({
      associationRule: 'configured-project-key-and-loaded-ticket',
      projectKey: effectiveProjectKey || null,
      githubUsers: Object.freeze(githubUsers),
      userAssociationRule: 'explicit-account-id-to-login',
      userAssociations: Object.freeze(userAssociations),
      linkedTicketCount: enrichedTickets.filter((ticket) => (
        ticket.github.branchCount > 0
        || ticket.github.commitCount > 0
        || ticket.github.pullRequestCount > 0
        || ticket.github.reviewCount > 0
      )).length,
    }),
  });
}

module.exports = Object.freeze({
  createJiraKeyPattern,
  extractJiraKey,
  extractJiraKeys,
  linkJiraAndGitHub,
  normalizeJiraKey,
});
