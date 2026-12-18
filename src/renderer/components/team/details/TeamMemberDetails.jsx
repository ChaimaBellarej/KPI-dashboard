import { useEffect, useRef } from 'react';
import AppIcon from '../../AppIcon';
import { teamAvatarClass, teamAvatarTones } from '../teamClasses';
import TeamGitHubActivity from './TeamGitHubActivity';
import TeamTicketList from './TeamTicketList';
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

const attentionBadge = 'inline-flex items-center gap-[6px] px-compact py-[5px] rounded-[8px] text-badge font-[750] whitespace-nowrap transition-colors duration-[180ms] max-[700px]:col-span-full max-[700px]:justify-self-start';
const attentionTones = Object.freeze({
  stable: 'bg-brand-soft text-[#397708]',
  warning: 'bg-[#fff4df] text-[#99600a]',
  critical: 'bg-[#fff0f0] text-[#c14343]',
  unavailable: 'bg-[#f1f3ef] text-muted',
});
const sectionCountBadge = 'min-w-[25px] h-[25px] grid place-items-center rounded-[8px] bg-brand-soft text-[#397708] text-badge';
const bugStatusBadge = 'px-[6px] py-[3px] rounded-[6px] bg-[#fff0f0] text-[#c14343] font-bold';
const backdrop = 'react-team-details-backdrop fixed inset-0 z-[var(--z-modal)] grid place-items-center p-panel bg-[rgba(247,249,245,0.68)] backdrop-blur-modal max-[700px]:p-3';
const dialog = 'react-team-details w-[min(860px,100%)] max-h-[min(820px,calc(100vh-48px))] overflow-auto border border-border rounded-app-panel bg-surface shadow-modal max-[700px]:max-h-[calc(100vh-24px)] max-[700px]:rounded-app-card';
const dialogHeader = 'sticky top-0 z-[2] flex items-center justify-between py-3 px-4 border-b border-border bg-[rgba(255,255,255,0.94)] backdrop-blur-[10px]';
const dialogHeading = 'flex items-center gap-[9px] text-body';
const dialogAvatar = '!size-8 !rounded-compact';
const closeButton = 'size-8 grid place-items-center p-0 border-0 rounded-compact bg-[#f4f6f1] cursor-pointer focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2';
const dialogContent = 'grid gap-content p-section';
const person = 'flex items-start justify-between gap-4 max-[700px]:flex-col';
const personCopy = 'min-w-0';
const personTitle = 'mt-[4px] mb-0 break-words text-page-title tracking-[-0.025em]';
const personMeta = 'mt-[5px] mb-0 text-muted text-secondary';
const attentionPanel = 'grid grid-cols-[28px_minmax(0,1fr)] gap-[9px] p-3 rounded-[12px]';
const attentionTonesPanel = Object.freeze({
  stable: 'bg-brand-soft text-[#397708]',
  warning: 'bg-[#fff8eb] text-[#99600a]',
  critical: 'bg-[#fff1f1] text-[#c14343]',
  unavailable: 'bg-[#f5f6f4] text-muted',
});
const attentionTitle = 'text-foreground text-secondary';
const attentionCopy = 'mt-[3px] mb-0 text-muted text-secondary leading-[1.45]';
const bugList = 'grid gap-[6px]';
const bugRow = 'min-w-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-compact m-0 p-compact rounded-compact bg-surface text-muted text-small';
const bugTitle = 'overflow-hidden text-foreground text-secondary text-ellipsis whitespace-nowrap';
const sprintList = 'grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-compact';
const sprintCard = 'min-w-0 grid gap-[4px] p-control border border-border rounded-control bg-surface';
const sprintTitle = 'overflow-hidden text-card-title text-ellipsis whitespace-nowrap';
const sprintRate = 'text-[#4a8f0d] text-label font-[750]';
const sprintCaption = 'text-muted text-small';

function DetailMetric({ label, value, caption }) {
  return <article className={detailsMetricArticle}><small className={detailsMetricLabel}>{label}</small><strong className={detailsMetricValue}>{value}</strong>{caption && <span className={detailsMetricCaption}>{caption}</span>}</article>;
}

function valueOrUnavailable(value, suffix = '') {
  return value === null || value === undefined ? '—' : `${value}${suffix}`;
}

function TeamMemberDetails({ member, onClose, capabilities }) {
  const closeRef = useRef(null);
  const primaryMetrics = [
    ['Livraison', valueOrUnavailable(member.deliveryRate, ' %'), `${member.delivered} / ${member.assigned} ${member.unit}`],
    ...(capabilities.capacity
      ? [['Charge', valueOrUnavailable(member.utilization, ' %'), member.loadStatus.label]]
      : []),
    ...(capabilities.quality
      ? [['Qualité', valueOrUnavailable(member.qualityRate, ' %'), member.category === 'qa' ? 'Tests réussis' : member.qualityRate === null ? 'Indisponible' : 'Qualité du code']]
      : []),
    ['Tickets actifs', valueOrUnavailable(member.activeTickets), `${valueOrUnavailable(member.blockedTickets)} bloqué${member.blockedTickets > 1 ? 's' : ''}`],
    ['Tickets Jira', `${valueOrUnavailable(member.jiraCompletedTickets)} / ${valueOrUnavailable(member.jiraAssignedTickets)}`, 'terminés / assignés'],
    ['Story points livrés', valueOrUnavailable(member.completedStoryPoints), member.assignedStoryPoints === null ? 'Indisponible' : `${member.assignedStoryPoints} assignés`],
  ];

  useEffect(() => {
    closeRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className={backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={dialog} role="dialog" aria-modal="true" aria-labelledby="react-team-details-title">
        <header className={dialogHeader}><div className={dialogHeading}><span className={`${teamAvatarClass} ${dialogAvatar} ${teamAvatarTones[member.category] || teamAvatarTones.development}`}>{member.initials}</span><strong>Fiche individuelle</strong></div><button className={closeButton} ref={closeRef} type="button" aria-label="Fermer la fiche du membre" onClick={onClose}><AppIcon name="close" size={18} /></button></header>
        <div className={dialogContent}>
          <div className={person}>
            <div className={personCopy}><span className={detailsEyebrow}>{member.categoryLabel}</span><h2 className={personTitle} id="react-team-details-title">{member.name}</h2><p className={personMeta}>{[member.role, member.teamPlatforms.length ? member.teamPlatforms.join(' / ') : 'Périmètre indisponible'].filter(Boolean).join(' · ')}</p></div>
            <span className={`${attentionBadge} ${attentionTones[member.attention.tone] || attentionTones.stable}`}><i className="h-[6px] w-[6px] rounded-full bg-current" aria-hidden="true" />{member.attention.label}</span>
          </div>

          <div className={`${attentionPanel} ${attentionTonesPanel[member.attention.tone] || attentionTonesPanel.stable}`}><AppIcon name="alert" size={18} /><div><strong className={attentionTitle}>{member.attention.detail}</strong><p className={attentionCopy}>{member.recommendation}</p></div></div>

          <div className={detailsMetricGrid}>
            {primaryMetrics.map(([label, value, caption]) => <DetailMetric key={label} label={label} value={value} caption={caption} />)}
          </div>

          <TeamGitHubActivity member={member} />

          {capabilities.qa && member.category === 'qa' && (
            <section className={detailsSection} aria-labelledby="react-team-qa-title">
              <header className={detailsSectionHeader}><div><span className={detailsEyebrow}>Qualité</span><h3 className={detailsTitle} id="react-team-qa-title">Activité QA</h3></div></header>
              <div className={detailsMetricGrid}>
                <DetailMetric label="Tests exécutés" value={valueOrUnavailable(member.testsExecuted)} />
                <DetailMetric label="Tests réussis" value={valueOrUnavailable(member.testsSuccessRate, ' %')} />
                <DetailMetric label="Bugs détectés" value={valueOrUnavailable(member.bugsFound)} />
                <DetailMetric label="Bugs validés" value={valueOrUnavailable(member.validatedBugs)} />
              </div>
            </section>
          )}

          <TeamTicketList tickets={member.linkedTickets} />

          <section className={detailsSection} aria-labelledby="react-team-bugs-title">
            <header className={detailsSectionHeader}><div><span className={detailsEyebrow}>Qualité</span><h3 className={detailsTitle} id="react-team-bugs-title">Bugs liés</h3></div><strong className={sectionCountBadge}>{member.linkedBugs.length}</strong></header>
            {member.linkedBugs.length ? <div className={bugList}>{member.linkedBugs.slice(0, 5).map((bug) => <p className={bugRow} key={bug.id}><span className={bugStatusBadge}>{bug.status || 'Statut indisponible'}</span><strong className={bugTitle}>{bug.id} · {bug.title}</strong></p>)}</div> : <p className={detailsEmpty}>Aucun bug associé dans le contexte sélectionné.</p>}
          </section>

          <section className={detailsSection} aria-labelledby="react-team-sprints-title">
            <header className={detailsSectionHeader}><div><span className={detailsEyebrow}>Historique sélectionné</span><h3 className={detailsTitle} id="react-team-sprints-title">Répartition par sprint</h3></div><strong className={sectionCountBadge}>{member.sprintBreakdown.length}</strong></header>
            {member.sprintBreakdown.length ? <div className={sprintList}>{member.sprintBreakdown.map((sprint) => <article className={sprintCard} key={sprint.sprintId}><strong className={sprintTitle}>{sprint.sprintName}</strong><span className={sprintRate}>{valueOrUnavailable(sprint.deliveryRate, ' % livré')}</span><small className={sprintCaption}>{sprint.delivered} / {sprint.assigned} {sprint.unit || member.unit}</small><small className={sprintCaption}>{member.category === 'qa' ? `${sprint.delivered} tests · ${sprint.bugsFound || 0} bugs détectés` : `${valueOrUnavailable(sprint.commits)} commits · ${valueOrUnavailable(sprint.pullRequests)} Pull requests`}</small></article>)}</div> : <p className={detailsEmpty}>La répartition par sprint est indisponible pour cette sélection.</p>}
          </section>
        </div>
      </section>
    </div>
  );
}

export default TeamMemberDetails;
