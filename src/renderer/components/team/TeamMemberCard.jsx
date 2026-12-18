import AppIcon from '../AppIcon';
import { teamAvatarClass, teamAvatarTones } from './teamClasses';

const attentionBadge = 'inline-flex items-center gap-[6px] px-compact py-[5px] rounded-[8px] text-badge font-[750] whitespace-nowrap transition-colors duration-[180ms] max-[700px]:col-span-full max-[700px]:justify-self-start';
const attentionTones = Object.freeze({
  stable: 'bg-brand-soft text-[#397708]',
  warning: 'bg-[#fff4df] text-[#99600a]',
  critical: 'bg-[#fff0f0] text-[#c14343]',
  unavailable: 'bg-[#f1f3ef] text-muted',
});
const memberCard = 'react-team-member w-full min-w-0 overflow-hidden p-0 border rounded-app-card bg-[#fdfefd] text-foreground [font:inherit] text-left cursor-pointer transition-[background-color,border-color,color,box-shadow,filter,transform] duration-200 ease hover:-translate-y-[2px] hover:border-[#d2ddca] hover:shadow-app-card-hover focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2';
const memberCardTones = Object.freeze({
  stable: 'border-border',
  warning: 'border-[#f1dfbd]',
  critical: 'border-[#f2caca]',
  unavailable: 'border-border',
});
const memberHeader = 'grid grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-control p-content border-b border-border max-[700px]:grid-cols-[38px_minmax(0,1fr)]';
const identity = 'min-w-0 grid gap-[2px]';
const identityName = 'overflow-hidden text-card-title text-ellipsis whitespace-nowrap';
const identityRole = 'overflow-hidden text-muted text-secondary text-ellipsis whitespace-nowrap';
const identityScope = 'text-subtle text-small';
const activityMetricGrid = 'grid grid-cols-4 gap-px bg-border max-[700px]:grid-cols-2';
const metricCell = 'min-w-0 grid content-start gap-[3px] p-[11px] bg-surface';
const metricLabel = 'text-subtle text-small';
const metricValue = 'break-words text-card-title';
const metricDetail = 'text-muted text-small leading-[1.35]';
const recommendation = 'grid grid-cols-[24px_minmax(0,1fr)] gap-compact py-[11px] px-[13px] bg-[#f7f9f5] text-[#4a8f0d]';
const recommendationTitle = 'block text-foreground text-secondary';
const recommendationCopy = 'mt-[3px] mb-0 text-muted text-small leading-[1.45]';

function valueOrUnavailable(value, suffix = '') {
  return value === null || value === undefined ? '—' : `${value}${suffix}`;
}

function Metric({ label, value, detail }) {
  return <div className={metricCell}><small className={metricLabel}>{label}</small><strong className={metricValue}>{value}</strong>{detail && <span className={metricDetail}>{detail}</span>}</div>;
}

function TeamMemberCard({ member, onOpen, capabilities }) {
  const primaryMetrics = [
    ['Livraison', valueOrUnavailable(member.deliveryRate, ' %'), `${member.delivered} / ${member.assigned} ${member.unit}`],
    ...(capabilities.capacity
      ? [['Charge', valueOrUnavailable(member.utilization, ' %'), member.loadStatus.label]]
      : []),
    ...(capabilities.quality
      ? [['Qualité', valueOrUnavailable(member.qualityRate, ' %'), member.category === 'qa' ? 'Tests réussis' : member.qualityRate === null ? 'Indisponible' : 'Qualité du code']]
      : []),
  ];
  const primaryMetricColumns = {
    1: 'grid-cols-1',
    2: 'grid-cols-2',
    3: 'grid-cols-3',
  }[primaryMetrics.length];
  const jiraMetrics = [
    ['Tickets assignés', valueOrUnavailable(member.jiraAssignedTickets)],
    ['Tickets terminés', valueOrUnavailable(member.jiraCompletedTickets)],
    ['Story points', valueOrUnavailable(member.completedStoryPoints), member.assignedStoryPoints === null ? 'Indisponible' : `${member.completedStoryPoints} / ${member.assignedStoryPoints} livrés`],
  ];
  const activityMetrics = member.category === 'qa'
    ? [
      ['Tests exécutés', valueOrUnavailable(member.testsExecuted)],
      ['Tests réussis', valueOrUnavailable(member.testsSuccessRate, ' %')],
      ['Bugs détectés', valueOrUnavailable(member.bugsFound)],
      ['Bugs validés', valueOrUnavailable(member.validatedBugs)],
    ]
    : [
      ['Commits', valueOrUnavailable(member.authoredCommits), member.mergeCommits === null ? null : `${member.mergeCommits} merge séparé${member.mergeCommits > 1 ? 's' : ''}`],
      ['Pull requests', valueOrUnavailable(member.pullRequests), member.mergedPullRequests === null ? null : `${member.mergedPullRequests} mergée${member.mergedPullRequests > 1 ? 's' : ''}`],
      ['Reviews', valueOrUnavailable(member.reviews), member.approvals === null ? null : `${member.approvals} approval${member.approvals > 1 ? 's' : ''}`],
      ['Bugs liés', valueOrUnavailable(member.bugsLinked)],
    ];

  return (
    <button type="button" className={`${memberCard} ${memberCardTones[member.attention.tone] || memberCardTones.stable}`} aria-label={`Ouvrir la fiche de ${member.name}`} onClick={() => onOpen(member.memberId)}>
      <header className={memberHeader}>
        <div className={`${teamAvatarClass} ${teamAvatarTones[member.category] || teamAvatarTones.development}`}>{member.initials}</div>
        <div className={identity}><strong className={identityName}>{member.name}</strong><span className={identityRole}>{member.role ? `${member.role} · ${member.categoryLabel}` : member.categoryLabel}</span><small className={identityScope}>{member.teamPlatforms.length ? member.teamPlatforms.join(' / ') : 'Périmètre non renseigné'}</small></div>
        <span className={`${attentionBadge} ${attentionTones[member.attention.tone] || attentionTones.stable}`}><i className="h-[6px] w-[6px] rounded-full bg-current" aria-hidden="true" />{member.attention.label}</span>
      </header>

      <div className={`grid ${primaryMetricColumns} gap-px border-b border-border bg-border`}>
        {primaryMetrics.map(([label, value, detail]) => <Metric key={label} label={label} value={value} detail={detail} />)}
      </div>

      <div className={activityMetricGrid}>
        {jiraMetrics.map(([label, value, detail]) => <Metric key={label} label={label} value={value} detail={detail} />)}
        {activityMetrics.map(([label, value, detail]) => <Metric key={label} label={label} value={value} detail={detail} />)}
      </div>

      <footer className={recommendation}><AppIcon name="lightbulb" size={16} /><div><strong className={recommendationTitle}>{member.attention.detail}</strong><p className={recommendationCopy}>{member.recommendation}</p></div></footer>
    </button>
  );
}

export default TeamMemberCard;
