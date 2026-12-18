import { useCallback, useEffect, useState } from 'react';
import AppIcon from '../AppIcon';
import TeamMemberCard from './TeamMemberCard';
import TeamMemberDetails from './details/TeamMemberDetails';

const resetButton = 'tw-button min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] border border-border rounded-control bg-[#fbfcfa] font-sans text-muted text-button font-bold cursor-pointer hover:border-[#cfe5bd] hover:bg-brand-soft hover:text-[#397708]';
const emptyPanel = 'min-w-0 min-h-[260px] flex items-center justify-center gap-[14px] p-[28px] border border-border rounded-app-panel bg-surface shadow-app-panel max-[700px]:items-start max-[700px]:flex-col';
const stateIcon = 'size-10 grid place-items-center shrink-0 rounded-[12px] bg-brand-soft text-[#397708] text-[0] tracking-normal';
const emptyLabel = 'text-[#4a8f0d] text-label font-[750] tracking-[0.08em] uppercase';
const emptyTitle = 'mt-[4px] mb-0 text-section-title tracking-[-0.015em]';
const emptyCopy = 'mt-[6px] mb-0 text-muted text-body';
const listPanel = 'react-team-list min-w-0 p-section border border-border rounded-app-panel bg-surface shadow-app-panel';
const listHeader = 'mb-[13px] flex items-start justify-between gap-section max-[700px]:flex-col';
const listEyebrow = 'text-[#4a8f0d] text-label font-[750] tracking-[0.08em] uppercase';
const listTitle = 'mt-[4px] mb-0 text-section-title tracking-[-0.015em]';
const listMeta = 'mt-[3px] mb-0 text-muted text-secondary';

function TeamGrid({ members, sprintCount, onReset, capabilities }) {
  const [activeMemberId, setActiveMemberId] = useState(null);
  const activeMember = members.find((member) => member.memberId === activeMemberId) || null;
  const closeDetails = useCallback(() => setActiveMemberId(null), []);

  useEffect(() => {
    if (activeMemberId && !activeMember) setActiveMemberId(null);
  }, [activeMemberId, activeMember]);

  if (!members.length) {
    return <section className={emptyPanel}><span className={stateIcon} aria-hidden="true"><AppIcon name="search" size={20} /></span><div><span className={emptyLabel}>Équipe</span><h2 className={emptyTitle}>Aucun membre ne correspond aux filtres</h2><p className={emptyCopy}>{capabilities.roles ? 'Modifiez la recherche, le métier ou le contexte sélectionné.' : 'Modifiez la recherche ou le contexte sélectionné.'}</p></div><button className={resetButton} type="button" onClick={onReset}>Réinitialiser les filtres</button></section>;
  }

  return (
    <section className={listPanel} aria-labelledby="react-team-list-title">
      <header className={listHeader}><div><span className={listEyebrow}>Vue unifiée</span><h2 className={listTitle} id="react-team-list-title">{capabilities.simulated ? 'Membres de l’équipe' : capabilities.live ? 'Membres Jira' : 'Développeurs et Testeurs / QA'}</h2></div><p className={listMeta}>{members.length} membre{members.length > 1 ? 's' : ''} · {sprintCount} sprint{sprintCount > 1 ? 's' : ''}</p></header>
      <div className="react-team-list__grid grid grid-cols-2 gap-3 max-[1200px]:grid-cols-1">{members.map((member) => <TeamMemberCard key={member.memberId} member={member} onOpen={setActiveMemberId} capabilities={capabilities} />)}</div>
      {activeMember && <TeamMemberDetails member={activeMember} onClose={closeDetails} capabilities={capabilities} />}
    </section>
  );
}

export default TeamGrid;
