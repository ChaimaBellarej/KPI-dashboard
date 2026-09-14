import AppIcon from '../AppIcon';

function TeamSummary({ summary, realData }) {
  const loadLabel = summary.averageLoad === null ? 'Indisponible' : `${summary.averageLoad} %`;
  return (
    <section className="react-team-summary" aria-label="Résumé de l’équipe">
      <article><span><AppIcon name="users" size={17} /></span><div><small>Membres</small><strong>{summary.members}</strong><p>{summary.developers} développement · {summary.testers} QA{summary.unassignedTickets ? ` · ${summary.unassignedTickets} ticket non assigné` : ''}</p></div></article>
      <article><span><AppIcon name="percentage" size={17} /></span><div><small>Charge moyenne</small><strong>{loadLabel}</strong><p>{summary.averageLoad === null ? 'Non fournie par Jira/GitHub' : 'Capacité affectée sur la sélection'}</p></div></article>
      <article className={summary.overloadedCount ? 'critical' : summary.attentionCount ? 'warning' : ''}><span><AppIcon name="alert" size={17} /></span><div><small>À examiner</small><strong>{summary.attentionCount}</strong><p>{summary.overloadedCount ? `${summary.overloadedCount} membre en surcharge` : realData ? 'Selon les tickets Jira' : 'Selon livraison, charge et qualité'}</p></div></article>
    </section>
  );
}

export default TeamSummary;
