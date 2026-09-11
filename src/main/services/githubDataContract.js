const JIRA_KEY_PATTERN = /SCRUM-\d+/i;

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function extractJiraKey(...values) {
  for (const value of values) {
    const match = clean(value).match(JIRA_KEY_PATTERN);
    if (match) return match[0].toUpperCase();
  }
  return null;
}

function normalizeRepository(repository = {}) {
  return Object.freeze({
    id: repository.id ?? null,
    name: repository.name || null,
    fullName: repository.full_name || null,
    owner: repository.owner?.login || null,
    private: repository.private === true,
    defaultBranch: repository.default_branch || null,
    description: repository.description || null,
    url: repository.html_url || null,
    createdAt: repository.created_at || null,
    updatedAt: repository.updated_at || null,
    pushedAt: repository.pushed_at || null,
  });
}

function normalizeBranch(branch = {}) {
  const name = branch.name || null;
  return Object.freeze({
    name,
    sha: branch.commit?.sha || null,
    protected: branch.protected === true,
    jiraKey: extractJiraKey(name),
  });
}

function normalizeCommit(commit = {}) {
  const message = commit.commit?.message || '';
  const parentCount = Array.isArray(commit.parents) ? commit.parents.length : 0;
  const isMergeCommit = parentCount > 1 || /^merge\s+(pull request|branch)\b/i.test(message);
  return Object.freeze({
    sha: commit.sha || null,
    message,
    author: commit.author?.login || commit.commit?.author?.name || 'Auteur inconnu',
    date: commit.commit?.author?.date || commit.commit?.committer?.date || null,
    url: commit.html_url || null,
    jiraKey: extractJiraKey(message),
    isMergeCommit,
  });
}

function normalizeReview(review = {}) {
  return Object.freeze({
    id: review.id ?? null,
    author: review.user?.login || 'Auteur inconnu',
    state: clean(review.state).toUpperCase() || null,
    submittedAt: review.submitted_at || null,
    commitSha: review.commit_id || null,
  });
}

function normalizePullRequest(pullRequest = {}, rawReviews = []) {
  const reviews = rawReviews.map(normalizeReview);
  const requestedReviewers = Array.isArray(pullRequest.requested_reviewers)
    ? pullRequest.requested_reviewers.map((reviewer) => reviewer?.login)
    : [];
  const reviewAuthors = reviews.map((review) => review.author);
  const approvals = unique(
    reviews.filter((review) => review.state === 'APPROVED').map((review) => review.author),
  );
  const title = pullRequest.title || '';
  const sourceBranch = pullRequest.head?.ref || null;

  return Object.freeze({
    number: pullRequest.number ?? null,
    title,
    author: pullRequest.user?.login || 'Auteur inconnu',
    state: pullRequest.state || null,
    draft: pullRequest.draft === true,
    merged: Boolean(pullRequest.merged_at || pullRequest.merged === true),
    createdAt: pullRequest.created_at || null,
    updatedAt: pullRequest.updated_at || null,
    closedAt: pullRequest.closed_at || null,
    mergedAt: pullRequest.merged_at || null,
    sourceBranch,
    targetBranch: pullRequest.base?.ref || null,
    reviewers: Object.freeze(unique([...requestedReviewers, ...reviewAuthors])),
    reviews: Object.freeze(reviews),
    approvals: Object.freeze(approvals),
    approvalCount: approvals.length,
    url: pullRequest.html_url || null,
    jiraKey: extractJiraKey(title, sourceBranch),
  });
}

module.exports = Object.freeze({
  extractJiraKey,
  normalizeRepository,
  normalizeBranch,
  normalizeCommit,
  normalizeReview,
  normalizePullRequest,
});
