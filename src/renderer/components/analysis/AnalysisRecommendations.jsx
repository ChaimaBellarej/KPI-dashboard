import AppIcon from '../AppIcon';

function AnalysisRecommendations({ recommendations, detailedAvailable, onOpenAlert }) {
  const values = detailedAvailable ? recommendations : [];
  return (
    <section className="react-analysis-section react-analysis-recommendations" aria-labelledby="react-analysis-recommendations-title">
      <header><div><span>Décision</span><h2 id="react-analysis-recommendations-title">Recommandations principales</h2></div><strong>{values.length}</strong></header>
      {!detailedAvailable ? <div className="react-analysis-unavailable"><AppIcon name="info" size={18} /><div><strong>Analyse historique agrégée</strong><p>Les recommandations détaillées nécessitent les tickets du contexte sélectionné.</p></div></div> : values.length ? <div>{values.map((item, index) => <button type="button" aria-label={`Consulter les éléments concernés par ${item.title}`} onClick={() => onOpenAlert(item)} className={`react-analysis-recommendation react-analysis-recommendation--${item.tone}`} key={item.id}><span>{index + 1}</span><div><small>{item.reference}</small><strong>{item.title}</strong><p>{item.cause}</p><em>{item.action}</em></div><AppIcon name="arrowRight" size={15} /></button>)}</div> : <div className="react-analysis-unavailable react-analysis-unavailable--success"><AppIcon name="quality" size={18} /><div><strong>Aucune action urgente</strong><p>Les indicateurs restent dans les seuils attendus.</p></div></div>}
    </section>
  );
}

export default AnalysisRecommendations;
