function valueOrUnavailable(value) {
  return value === null || value === undefined ? '—' : value;
}

function TeamGitHubActivity({ member }) {
  if (member.category !== 'development') return null;
  const activity = member.githubActivity || {};
  const hasDetailedActivity = activity.authoredCommits?.length
    || activity.mergeCommits?.length
    || activity.pullRequests?.length
    || activity.reviews?.length;

  return (
    <section className="react-team-details__section" aria-labelledby="react-team-github-title">
      <header><div><span>GitHub lié à Jira</span><h3 id="react-team-github-title">Activité de développement</h3></div></header>
      <div className="react-team-details__metric-grid">
        <article><small>Commits de travail</small><strong>{valueOrUnavailable(member.authoredCommits)}</strong></article>
        <article><small>Merge commits</small><strong>{valueOrUnavailable(member.mergeCommits)}</strong></article>
        <article><small>Pull requests</small><strong>{valueOrUnavailable(member.pullRequests)}</strong><span>{member.mergedPullRequests === null ? 'Merges indisponibles' : `${member.mergedPullRequests} mergée${member.mergedPullRequests > 1 ? 's' : ''}`}</span></article>
        <article><small>Reviews</small><strong>{valueOrUnavailable(member.reviews)}</strong><span>{member.approvals === null ? 'Approvals indisponibles' : `${member.approvals} approval${member.approvals > 1 ? 's' : ''}`}</span></article>
      </div>
      {hasDetailedActivity ? (
        <div className="react-team-github-lists">
          {!!activity.authoredCommits?.length && <div><strong>Commits</strong>{activity.authoredCommits.slice(0, 5).map((commit) => <p key={commit.sha}><span>{String(commit.sha || '').slice(0, 7)}</span>{commit.message || 'Message indisponible'}</p>)}</div>}
          {!!activity.pullRequests?.length && <div><strong>Pull requests</strong>{activity.pullRequests.slice(0, 5).map((pullRequest) => <p key={pullRequest.number}><span>#{pullRequest.number}</span>{pullRequest.title || 'Titre indisponible'}</p>)}</div>}
        </div>
      ) : <p className="react-team-details__empty">Aucun détail GitHub lié aux tickets Jira n’est disponible.</p>}
    </section>
  );
}

export default TeamGitHubActivity;
