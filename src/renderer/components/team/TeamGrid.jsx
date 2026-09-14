import { useCallback, useEffect, useState } from 'react';
import AppIcon from '../AppIcon';
import TeamMemberCard from './TeamMemberCard';
import TeamMemberDetails from './details/TeamMemberDetails';

function TeamGrid({ members, sprintCount, onReset }) {
  const [activeMemberId, setActiveMemberId] = useState(null);
  const activeMember = members.find((member) => member.memberId === activeMemberId) || null;
  const closeDetails = useCallback(() => setActiveMemberId(null), []);

  useEffect(() => {
    if (activeMemberId && !activeMember) setActiveMemberId(null);
  }, [activeMemberId, activeMember]);

  if (!members.length) {
    return <section className="react-team-empty"><span className="react-state-icon" aria-hidden="true"><AppIcon name="search" size={20} /></span><div><span>Équipe</span><h2>Aucun membre ne correspond aux filtres</h2><p>Modifiez la recherche, le métier ou le contexte sélectionné.</p></div><button type="button" onClick={onReset}>Réinitialiser les filtres</button></section>;
  }

  return (
    <section className="react-team-list" aria-labelledby="react-team-list-title">
      <header><div><span>Vue unifiée</span><h2 id="react-team-list-title">Développeurs et Testeurs / QA</h2></div><p>{members.length} membre{members.length > 1 ? 's' : ''} · {sprintCount} sprint{sprintCount > 1 ? 's' : ''}</p></header>
      <div className="react-team-list__grid">{members.map((member) => <TeamMemberCard key={member.memberId} member={member} onOpen={setActiveMemberId} />)}</div>
      {activeMember && <TeamMemberDetails member={activeMember} onClose={closeDetails} />}
    </section>
  );
}

export default TeamGrid;
