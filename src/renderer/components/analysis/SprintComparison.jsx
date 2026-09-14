import AppIcon from '../AppIcon';

const presentation = Object.freeze({
  completion: Object.freeze({ label: 'Complétion', icon: 'percentage' }),
  reliability: Object.freeze({ label: 'Fiabilité', icon: 'target' }),
  quality: Object.freeze({ label: 'Qualité', icon: 'quality' }),
  blockage: Object.freeze({ label: 'Blocage', icon: 'blocked' }),
});

function SprintComparison({ variations, comparisonLabel, loading }) {
  return (
    <section className="react-analysis-section" aria-labelledby="react-analysis-comparison-title">
      <header><div><span>Évolution</span><h2 id="react-analysis-comparison-title">Par rapport à la période précédente</h2></div><p>{loading ? 'Chargement de l’historique…' : comparisonLabel}</p></header>
      <div className="react-analysis-variation-grid">{variations.map((item) => {
        const view = presentation[item.key];
        return <article key={item.key}><span><AppIcon name={view.icon} size={16} /></span><div><small>{view.label}</small><strong>{item.value} %</strong></div><em className={`react-analysis-variation--${item.variation?.tone || 'neutral'}`}>{loading ? 'Chargement…' : item.variation?.label || 'Pas de comparaison disponible'}</em></article>;
      })}</div>
    </section>
  );
}

export default SprintComparison;
