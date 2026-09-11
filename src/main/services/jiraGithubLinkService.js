const JIRA_KEY_PATTERN = /^SCRUM-\d+$/i;

function normalizeJiraKey(value) {
  const key = String(value || '').trim().toUpperCase();
  return JIRA_KEY_PATTERN.test(key) ? key : null;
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
      jiraKey: normalizeJiraKey(pullRequest.jiraKey),
    }))
  ));
}

function resolveReviews(pullRequests, reviews) {
  if (!Array.isArray(reviews) || !reviews.length) return flattenReviews(pullRequests);
  const pullRequestByNumber = new Map(
    pullRequests.map((pullRequest) => [Number(pullRequest.number), pullRequest]),
  );

  return reviews.map((review) => {
    const pullRequest = pullRequestByNumber.get(Number(review.pullRequestNumber));
    return {
      ...review,
      jiraKey: normalizeJiraKey(review.jiraKey || pullRequest?.jiraKey),
    };
  });
}

function findExactGitHubUser(assignee, githubUsers) {
  const comparableAssignee = String(assignee || '').trim().toLowerCase();
  if (!comparableAssignee || comparableAssignee === 'non assigné') return null;
  return githubUsers.find((user) => String(user).toLowerCase() === comparableAssignee) || null;
}

function buildGitHubActivity(commits, pullRequests, reviews, githubUsers, assignee) {
  const mergeCommits = commits.filter((commit) => commit.isMergeCommit === true);
  const authoredCommits = commits.filter((commit) => commit.isMergeCommit !== true);
  const approvals = reviews.filter((review) => String(review.state).toUpperCase() === 'APPROVED');
  const reviewers = unique(reviews.map((review) => review.author));
  const approvers = unique(approvals.map((review) => review.author));

  return Object.freeze({
    commits: Object.freeze([...commits]),
    authoredCommits: Object.freeze(authoredCommits),
    mergeCommits: Object.freeze(mergeCommits),
    pullRequests: Object.freeze([...pullRequests]),
    reviews: Object.freeze([...reviews]),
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
    matchedGitHubUser: findExactGitHubUser(assignee, githubUsers),
  });
}

function linkJiraAndGitHub({ tickets = [], commits = [], pullRequests = [], reviews = [] } = {}) {
  const safeTickets = Array.isArray(tickets) ? tickets : [];
  const safeCommits = Array.isArray(commits) ? commits : [];
  const safePullRequests = Array.isArray(pullRequests) ? pullRequests : [];
  const safeReviews = resolveReviews(safePullRequests, reviews);
  const ticketByKey = new Map();
  safeTickets.forEach((ticket) => {
    const key = normalizeJiraKey(ticket?.key);
    if (key) ticketByKey.set(key, ticket);
  });

  const githubUsers = unique([
    ...safeCommits.map((commit) => commit.author),
    ...safePullRequests.map((pullRequest) => pullRequest.author),
    ...safeReviews.map((review) => review.author),
  ].filter((user) => user && user !== 'Auteur inconnu'));
  const commitsByKey = new Map();
  const pullRequestsByKey = new Map();
  const reviewsByKey = new Map();
  const unlinkedCommits = [];
  const unlinkedPullRequests = [];
  const unlinkedReviews = [];

  safeCommits.forEach((commit) => {
    const key = normalizeJiraKey(commit.jiraKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedCommits.push(commit);
      return;
    }
    commitsByKey.set(key, [...(commitsByKey.get(key) || []), commit]);
  });

  safePullRequests.forEach((pullRequest) => {
    const key = normalizeJiraKey(pullRequest.jiraKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedPullRequests.push(pullRequest);
      return;
    }
    pullRequestsByKey.set(key, [...(pullRequestsByKey.get(key) || []), pullRequest]);
  });

  safeReviews.forEach((review) => {
    const key = normalizeJiraKey(review.jiraKey);
    if (!key || !ticketByKey.has(key)) {
      unlinkedReviews.push(review);
      return;
    }
    reviewsByKey.set(key, [...(reviewsByKey.get(key) || []), review]);
  });

  const enrichedTickets = safeTickets.map((ticket) => {
    const key = normalizeJiraKey(ticket.key);
    const github = buildGitHubActivity(
      commitsByKey.get(key) || [],
      pullRequestsByKey.get(key) || [],
      reviewsByKey.get(key) || [],
      githubUsers,
      ticket.assignee,
    );
    return Object.freeze({ ...ticket, github });
  });

  const unlinkedGithub = Object.freeze({
    commits: Object.freeze(unlinkedCommits),
    pullRequests: Object.freeze(unlinkedPullRequests),
    reviews: Object.freeze(unlinkedReviews),
    commitCount: unlinkedCommits.length,
    pullRequestCount: unlinkedPullRequests.length,
    reviewCount: unlinkedReviews.length,
    totalCount: unlinkedCommits.length + unlinkedPullRequests.length + unlinkedReviews.length,
  });

  return Object.freeze({
    tickets: Object.freeze(enrichedTickets),
    unlinkedGithub,
    metadata: Object.freeze({
      associationRule: 'exact-jira-key',
      githubUsers: Object.freeze(githubUsers),
      linkedTicketCount: enrichedTickets.filter((ticket) => (
        ticket.github.commitCount > 0
        || ticket.github.pullRequestCount > 0
        || ticket.github.reviewCount > 0
      )).length,
    }),
  });
}

module.exports = Object.freeze({ linkJiraAndGitHub, normalizeJiraKey });
