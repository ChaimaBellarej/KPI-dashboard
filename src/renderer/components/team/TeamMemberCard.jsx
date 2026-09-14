import AppIcon from '../AppIcon';

function valueOrUnavailable(value, suffix = '') {
  return value === null || value === undefined ? '—' : `${value}${suffix}`;
}

function Metric({ label, value, detail }) {
  return <div><small>{label}</small><strong>{value}</strong>{detail && <span>{detail}</span>}</div>;
}

function TeamMemberCard({ member, onOpen }) {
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
    <button type="button" className={`react-team-member react-team-member--${member.attention.tone}`} aria-label={`Ouvrir la fiche de ${member.name}`} onClick={() => onOpen(member.memberId)}>
      <header>
        <div className={`react-team-avatar react-team-avatar--${member.category}`}>{member.initials}</div>
        <div className="react-team-identity"><strong>{member.name}</strong><span>{member.role} · {member.categoryLabel}</span><small>{member.teamPlatforms.length ? member.teamPlatforms.join(' / ') : 'Périmètre non renseigné'}</small></div>
        <span className={`react-team-attention react-team-attention--${member.attention.tone}`}><i aria-hidden="true" />{member.attention.label}</span>
      </header>

      <div className="react-team-core-metrics">
        <Metric label="Livraison" value={`${member.deliveryRate} %`} detail={`${member.delivered} / ${member.assigned} ${member.unit}`} />
        <Metric label="Charge" value={valueOrUnavailable(member.utilization, ' %')} detail={member.loadStatus.label} />
        <Metric label="Qualité" value={valueOrUnavailable(member.qualityRate, ' %')} detail={member.category === 'qa' ? 'Tests réussis' : member.qualityRate === null ? 'Indisponible' : 'Qualité du code'} />
      </div>

      <div className="react-team-member__metrics">
        {jiraMetrics.map(([label, value, detail]) => <Metric key={label} label={label} value={value} detail={detail} />)}
        {activityMetrics.map(([label, value, detail]) => <Metric key={label} label={label} value={value} detail={detail} />)}
      </div>

      <footer><AppIcon name="lightbulb" size={16} /><div><strong>{member.attention.detail}</strong><p>{member.recommendation}</p></div></footer>
    </button>
  );
}

export default TeamMemberCard;
