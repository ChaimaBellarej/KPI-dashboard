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

function TeamSummary({ summary, realData }) {
  const loadLabel = summary.averageLoad === null ? 'Indisponible' : `${summary.averageLoad} %`;
  const attentionTone = summary.overloadedCount ? 'critical' : summary.attentionCount ? 'warning' : 'stable';
  return (
    <section className="react-team-summary grid grid-cols-3 gap-3 max-[700px]:grid-cols-1" aria-label="Résumé de l’équipe">
      <article className={`${summaryCard} border-border`}><span className={`${summaryIcon} ${iconTones.stable}`}><AppIcon name="users" size={17} /></span><div className={summaryCopy}><small className={summaryLabel}>Membres</small><strong className={summaryValue}>{summary.members}</strong><p className={summaryCaption}>{summary.developers} développement · {summary.testers} QA{summary.unassignedTickets ? ` · ${summary.unassignedTickets} ticket non assigné` : ''}</p></div></article>
      <article className={`${summaryCard} border-border`}><span className={`${summaryIcon} ${iconTones.stable}`}><AppIcon name="percentage" size={17} /></span><div className={summaryCopy}><small className={summaryLabel}>Charge moyenne</small><strong className={summaryValue}>{loadLabel}</strong><p className={summaryCaption}>{summary.averageLoad === null ? 'Non fournie par Jira/GitHub' : 'Capacité affectée sur la sélection'}</p></div></article>
      <article className={`${summaryCard} ${summaryTones[attentionTone]}`}><span className={`${summaryIcon} ${iconTones[attentionTone]}`}><AppIcon name="alert" size={17} /></span><div className={summaryCopy}><small className={summaryLabel}>À examiner</small><strong className={summaryValue}>{summary.attentionCount}</strong><p className={summaryCaption}>{summary.overloadedCount ? `${summary.overloadedCount} membre en surcharge` : realData ? 'Selon les tickets Jira' : 'Selon livraison, charge et qualité'}</p></div></article>
    </section>
  );
}

export default TeamSummary;
