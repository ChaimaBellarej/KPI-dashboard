import { getDeadlinePresentation } from '../../services/deadlinePresentation';

const breakdownPanel = 'react-analysis-risk-breakdown p-content border border-border rounded-app-panel bg-[#f5faef] shadow-app-panel';
const factorCard = 'grid grid-cols-[1fr_auto] gap-x-compact gap-y-[4px] p-[9px] border border-[#dce8d3] rounded-control bg-surface';
const factorGrid = 'mt-control grid grid-cols-4 gap-[7px] max-[900px]:grid-cols-2 max-[480px]:grid-cols-1';

function RiskBreakdown({ factors, score, metrics }) {
  const deadline = getDeadlinePresentation(metrics);
  const displayedFactors = factors.map((factor) => factor.key === 'deadline' && deadline
    ? { ...factor, label: deadline.label } : factor);
  const availableFactors = factors.filter((factor) => factor.score !== null && factor.score !== undefined);
  const total = availableFactors.reduce((sum, factor) => sum + factor.score, 0);
  return (
    <section className={breakdownPanel} aria-label="Calcul du risque global">
      <div className="flex flex-wrap items-center gap-compact"><span className="text-muted text-secondary font-bold">Facteurs cumulés</span><strong className="text-[15px]">{score === null ? '—' : total}</strong><i className="text-subtle not-italic">=</i><span className="text-muted text-secondary font-bold">Score de risque</span><strong className="text-[15px]">{score === null ? 'Indisponible' : `${score} / 8`}</strong></div>
      <div className={factorGrid}>{displayedFactors.map((factor) => <article className={factorCard} key={factor.key}><small className="col-span-full text-muted text-small">{factor.label}</small><strong className="text-secondary">{factor.score === null ? 'Indisponible' : `${factor.score} point${factor.score > 1 ? 's' : ''}`}</strong><span className="text-[#b04646] text-secondary font-extrabold">{factor.score === null ? '—' : `+${factor.score}`}</span></article>)}</div>
      <p className="mt-control mb-0 text-muted text-small">Stable sous 2 points, À surveiller entre 2 et 3 points, Critique à partir de 4 points.</p>
    </section>
  );
}

export default RiskBreakdown;
