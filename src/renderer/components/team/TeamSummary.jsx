import AppIcon from '../AppIcon';

const summaryCard = 'min-w-0 grid grid-cols-[34px_minmax(0,1fr)] gap-[11px] p-[15px] border border-border rounded-[15px] bg-surface shadow-[0_7px_22px_rgba(17,17,17,0.03)]';
const summaryTones = Object.freeze({
  stable: 'border-border',
  warning: 'border-[#f1dfbd]',
  critical: 'border-[#f2caca]',
});
const iconTones = Object.freeze({
  stable: 'bg-brand-soft text-[#4a8f0d]',
  warning: 'bg-[#fff4df] text-[#99600a]',
  critical: 'bg-[#fff0f0] text-[#c14343]',
});
const summaryIcon = 'size-[34px] grid place-items-center rounded-control';
const summaryCopy = 'min-w-0 grid gap-[3px]';
const summaryLabel = 'text-muted text-label font-bold';
const summaryValue = 'text-page-title leading-[1.05]';
const summaryCaption = 'm-0 break-words text-subtle text-small leading-[1.4]';

function TeamSummary({ summary, capabilities }) {
  const loadLabel = summary.averageLoad === null ? 'Indisponible' : `${summary.averageLoad} %`;
  const attentionTone = summary.overloadedCount ? 'critical' : summary.attentionCount ? 'warning' : 'stable';
  const gridColumns = capabilities.capacity ? 'grid-cols-3' : 'grid-cols-2';
  const memberCaption = capabilities.simulated
    ? 'Membres avec des tickets assignés'
    : capabilities.live
    ? `Membres issus des assignations Jira${summary.unassignedTickets ? ` · ${summary.unassignedTickets} ticket non assigné` : ''}`
    : `${summary.developers} développement · ${summary.testers} QA${summary.unassignedTickets ? ` · ${summary.unassignedTickets} ticket non assigné` : ''}`;
  return (
    <section className={`react-team-summary grid ${gridColumns} gap-3 max-[700px]:grid-cols-1`} aria-label="Résumé de l’équipe">
      <article className={`${summaryCard} border-border`}><span className={`${summaryIcon} ${iconTones.stable}`}><AppIcon name="users" size={17} /></span><div className={summaryCopy}><small className={summaryLabel}>Membres</small><strong className={summaryValue}>{summary.members}</strong><p className={summaryCaption}>{memberCaption}</p></div></article>
      {capabilities.capacity && <article className={`${summaryCard} border-border`}><span className={`${summaryIcon} ${iconTones.stable}`}><AppIcon name="percentage" size={17} /></span><div className={summaryCopy}><small className={summaryLabel}>Charge moyenne</small><strong className={summaryValue}>{loadLabel}</strong><p className={summaryCaption}>{summary.averageLoad === null ? 'Non fournie par Jira/GitHub' : 'Capacité affectée sur la sélection'}</p></div></article>}
      <article className={`${summaryCard} ${summaryTones[attentionTone]}`}><span className={`${summaryIcon} ${iconTones[attentionTone]}`}><AppIcon name="alert" size={17} /></span><div className={summaryCopy}><small className={summaryLabel}>À examiner</small><strong className={summaryValue}>{summary.attentionCount}</strong><p className={summaryCaption}>{summary.overloadedCount ? `${summary.overloadedCount} membre en surcharge` : capabilities.simulated ? 'Selon les tickets sélectionnés' : capabilities.live ? 'Selon les tickets Jira' : 'Selon livraison, charge et qualité'}</p></div></article>
    </section>
  );
}

export default TeamSummary;
