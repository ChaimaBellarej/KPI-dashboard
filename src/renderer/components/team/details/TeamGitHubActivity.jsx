import {
  detailsEmpty,
  detailsEyebrow,
  detailsMetricArticle,
  detailsMetricCaption,
  detailsMetricGrid,
  detailsMetricLabel,
  detailsMetricValue,
  detailsSection,
  detailsSectionHeader,
  detailsTitle,
} from './teamDetailsClasses';

const githubLists = 'grid grid-cols-2 gap-[9px] max-[700px]:grid-cols-1';
const githubList = 'min-w-0 p-control border border-border rounded-control bg-surface';
const githubListTitle = 'block mb-[6px] text-label';
const githubItem = 'min-w-0 flex gap-[7px] mt-[5px] mb-0 overflow-hidden text-muted text-small text-ellipsis whitespace-nowrap';
const githubReference = 'shrink-0 text-[#4a8f0d] font-[750]';

function ActivityMetric({ label, value, caption }) {
  return <article className={detailsMetricArticle}><small className={detailsMetricLabel}>{label}</small><strong className={detailsMetricValue}>{value}</strong>{caption && <span className={detailsMetricCaption}>{caption}</span>}</article>;
}

function valueOrUnavailable(value) {
  return value === null || value === undefined ? '—' : value;
}

function TeamGitHubActivity({ member }) {
  if (member.category === 'qa') return null;
  const activity = member.githubActivity || {};
  const hasDetailedActivity = activity.authoredCommits?.length
    || activity.mergeCommits?.length
    || activity.pullRequests?.length
    || activity.reviews?.length;

  return (
    <section className={detailsSection} aria-labelledby="react-team-github-title">
      <header className={detailsSectionHeader}><div><span className={detailsEyebrow}>GitHub lié à Jira</span><h3 className={detailsTitle} id="react-team-github-title">Activité de développement</h3></div></header>
      <div className={detailsMetricGrid}>
        <ActivityMetric label="Commits de travail" value={valueOrUnavailable(member.authoredCommits)} />
        <ActivityMetric label="Merge commits" value={valueOrUnavailable(member.mergeCommits)} />
        <ActivityMetric label="Pull requests" value={valueOrUnavailable(member.pullRequests)} caption={member.mergedPullRequests === null ? 'Merges indisponibles' : `${member.mergedPullRequests} mergée${member.mergedPullRequests > 1 ? 's' : ''}`} />
        <ActivityMetric label="Reviews" value={valueOrUnavailable(member.reviews)} caption={member.approvals === null ? 'Approvals indisponibles' : `${member.approvals} approval${member.approvals > 1 ? 's' : ''}`} />
      </div>
      {hasDetailedActivity ? (
        <div className={githubLists}>
          {!!activity.authoredCommits?.length && <div className={githubList}><strong className={githubListTitle}>Commits</strong>{activity.authoredCommits.slice(0, 5).map((commit) => <p className={githubItem} key={commit.sha}><span className={githubReference}>{String(commit.sha || '').slice(0, 7)}</span>{commit.message || 'Message indisponible'}</p>)}</div>}
          {!!activity.pullRequests?.length && <div className={githubList}><strong className={githubListTitle}>Pull requests</strong>{activity.pullRequests.slice(0, 5).map((pullRequest) => <p className={githubItem} key={pullRequest.number}><span className={githubReference}>#{pullRequest.number}</span>{pullRequest.title || 'Titre indisponible'}</p>)}</div>}
        </div>
      ) : <p className={detailsEmpty}>{member.githubMetricsAvailable === false ? 'Association Jira/GitHub non configurée pour ce membre.' : 'Aucun détail GitHub lié aux tickets Jira n’est disponible.'}</p>}
    </section>
  );
}

export default TeamGitHubActivity;
