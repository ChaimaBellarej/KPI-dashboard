import AppIcon from '../AppIcon';
import { analysisEyebrow, analysisSection, analysisSectionCopy, analysisSectionHeader, analysisSectionTitle } from './analysisClasses';

const presentation = Object.freeze({
  completion: Object.freeze({ label: 'Complétion', icon: 'percentage' }),
  reliability: Object.freeze({ label: 'Fiabilité', icon: 'target' }),
  quality: Object.freeze({ label: 'Qualité', icon: 'quality' }),
  blockage: Object.freeze({ label: 'Blocage', icon: 'blocked' }),
});
const comparisonCard = 'min-w-0 grid grid-cols-[29px_minmax(0,1fr)] items-center gap-[7px] p-control border border-border rounded-[11px] bg-[#fbfcfa]';
const variationTones = Object.freeze({
  positive: 'text-[#397708]',
  negative: 'text-[#c14343]',
  neutral: 'text-muted',
});

function SprintComparison({ variations, comparisonLabel, loading }) {
  return (
    <section className={analysisSection} aria-labelledby="react-analysis-comparison-title">
      <header className={analysisSectionHeader}><div><span className={analysisEyebrow}>Évolution</span><h2 className={analysisSectionTitle} id="react-analysis-comparison-title">Par rapport à la période précédente</h2></div><p className={analysisSectionCopy}>{loading ? 'Chargement de l’historique…' : comparisonLabel}</p></header>
      <div className="react-analysis-variation-grid mt-[12px] grid grid-cols-4 gap-compact max-[900px]:grid-cols-2 max-[480px]:grid-cols-1">{variations.map((item) => {
        const view = presentation[item.key];
        const tone = item.variation?.tone || 'neutral';
        return <article className={comparisonCard} key={item.key}><span className="row-span-2 size-[29px] grid place-items-center rounded-compact bg-brand-soft text-[#397708]"><AppIcon name={view.icon} size={16} /></span><div><small className="text-muted text-small">{item.label || view.label}</small><strong className="mt-0.5 block text-chart-title">{item.value === null || item.value === undefined ? '—' : `${item.value} %`}</strong></div><em className={`col-span-full border-t border-border pt-[6px] text-small not-italic font-[750] ${variationTones[tone] || variationTones.neutral}`}>{loading ? 'Chargement…' : item.variation?.label || 'Pas de comparaison disponible'}</em></article>;
      })}</div>
    </section>
  );
}

export default SprintComparison;
