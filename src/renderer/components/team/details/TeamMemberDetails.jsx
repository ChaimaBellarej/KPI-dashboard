import { useEffect, useRef } from 'react';
import AppIcon from '../../AppIcon';
import TeamGitHubActivity from './TeamGitHubActivity';
import TeamTicketList from './TeamTicketList';

function valueOrUnavailable(value, suffix = '') {
  return value === null || value === undefined ? '—' : `${value}${suffix}`;
}

function TeamMemberDetails({ member, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="react-team-details-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="react-team-details" role="dialog" aria-modal="true" aria-labelledby="react-team-details-title">
        <header><div><span className={`react-team-avatar react-team-avatar--${member.category}`}>{member.initials}</span><strong>Fiche individuelle</strong></div><button ref={closeRef} type="button" aria-label="Fermer la fiche du membre" onClick={onClose}><AppIcon name="close" size={18} /></button></header>
        <div className="react-team-details__content">
          <div className="react-team-details__person">
            <div><span>{member.categoryLabel}</span><h2 id="react-team-details-title">{member.name}</h2><p>{member.role} · {member.teamPlatforms.length ? member.teamPlatforms.join(' / ') : 'Périmètre indisponible'}</p></div>
            <span className={`react-team-attention react-team-attention--${member.attention.tone}`}><i aria-hidden="true" />{member.attention.label}</span>
          </div>

          <div className={`react-team-details__attention react-team-details__attention--${member.attention.tone}`}><AppIcon name="alert" size={18} /><div><strong>{member.attention.detail}</strong><p>{member.recommendation}</p></div></div>

          <div className="react-team-details__metric-grid">
            <article><small>Livraison</small><strong>{member.deliveryRate} %</strong><span>{member.delivered} / {member.assigned} {member.unit}</span></article>
            <article><small>Charge</small><strong>{valueOrUnavailable(member.utilization, ' %')}</strong><span>{member.loadStatus.label}</span></article>
            <article><small>Qualité</small><strong>{valueOrUnavailable(member.qualityRate, ' %')}</strong><span>{member.qualityRate === null ? 'Indisponible' : member.category === 'qa' ? 'Tests réussis' : 'Qualité du code'}</span></article>
            <article><small>Tickets actifs</small><strong>{member.activeTickets}</strong><span>{member.blockedTickets} bloqué{member.blockedTickets > 1 ? 's' : ''}</span></article>
            <article><small>Tickets Jira</small><strong>{valueOrUnavailable(member.jiraCompletedTickets)} / {valueOrUnavailable(member.jiraAssignedTickets)}</strong><span>terminés / assignés</span></article>
            <article><small>Story points livrés</small><strong>{valueOrUnavailable(member.completedStoryPoints)}</strong><span>{member.assignedStoryPoints === null ? 'Indisponible' : `${member.assignedStoryPoints} assignés`}</span></article>
          </div>

          <TeamGitHubActivity member={member} />

          {member.category === 'qa' && (
            <section className="react-team-details__section" aria-labelledby="react-team-qa-title">
              <header><div><span>Qualité</span><h3 id="react-team-qa-title">Activité QA</h3></div></header>
              <div className="react-team-details__metric-grid">
                <article><small>Tests exécutés</small><strong>{valueOrUnavailable(member.testsExecuted)}</strong></article>
                <article><small>Tests réussis</small><strong>{valueOrUnavailable(member.testsSuccessRate, ' %')}</strong></article>
                <article><small>Bugs détectés</small><strong>{valueOrUnavailable(member.bugsFound)}</strong></article>
                <article><small>Bugs validés</small><strong>{valueOrUnavailable(member.validatedBugs)}</strong></article>
              </div>
            </section>
          )}

          <TeamTicketList tickets={member.linkedTickets} />

          <section className="react-team-details__section" aria-labelledby="react-team-bugs-title">
            <header><div><span>Qualité</span><h3 id="react-team-bugs-title">Bugs liés</h3></div><strong>{member.linkedBugs.length}</strong></header>
            {member.linkedBugs.length ? <div className="react-team-bug-list">{member.linkedBugs.slice(0, 5).map((bug) => <p key={bug.id}><span>{bug.status || 'Statut indisponible'}</span><strong>{bug.id} · {bug.title}</strong></p>)}</div> : <p className="react-team-details__empty">Aucun bug associé dans le contexte sélectionné.</p>}
          </section>

          <section className="react-team-details__section" aria-labelledby="react-team-sprints-title">
            <header><div><span>Historique sélectionné</span><h3 id="react-team-sprints-title">Répartition par sprint</h3></div><strong>{member.sprintBreakdown.length}</strong></header>
            {member.sprintBreakdown.length ? <div className="react-team-sprint-list">{member.sprintBreakdown.map((sprint) => <article key={sprint.sprintId}><strong>{sprint.sprintName}</strong><span>{sprint.deliveryRate} % livré</span><small>{sprint.delivered} / {sprint.assigned} {sprint.unit || member.unit}</small><small>{member.category === 'qa' ? `${sprint.delivered} tests · ${sprint.bugsFound || 0} bugs détectés` : `${sprint.commits || 0} commits · ${sprint.pullRequests || 0} Pull requests`}</small></article>)}</div> : <p className="react-team-details__empty">La répartition par sprint est indisponible pour cette sélection.</p>}
          </section>
        </div>
      </section>
    </div>
  );
}

export default TeamMemberDetails;
