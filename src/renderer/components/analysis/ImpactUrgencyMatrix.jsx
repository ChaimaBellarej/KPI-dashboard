import AppIcon from '../AppIcon';
import { analysisEyebrow, analysisSection, analysisSectionCopy, analysisSectionHeader, analysisSectionTitle, analysisUnavailable } from './analysisClasses';

const levels = Object.freeze(['high', 'medium', 'low']);
const labels = Object.freeze({ high: 'Fort', medium: 'Moyen', low: 'Faible' });
function ImpactUrgencyMatrix({ matrix, selectionLabel, onOpenItem }) {
  return (
    <section className={analysisSection} aria-labelledby="react-analysis-matrix-title">
      <header className={analysisSectionHeader}><div><span className={analysisEyebrow}>Priorisation</span><h2 className={analysisSectionTitle} id="react-analysis-matrix-title">Matrice Impact × Urgence</h2></div><p className={analysisSectionCopy}>Les éléments en haut à droite nécessitent une action immédiate.</p></header>
      {!matrix.available ? <div className={`react-analysis-unavailable ${analysisUnavailable}`}><AppIcon name="info" size={18} /><div><strong>Matrice détaillée indisponible</strong><p>Les tickets et bugs détaillés ne sont pas disponibles pour {selectionLabel}.</p></div></div> : (
        <div className="react-analysis-matrix" role="table" aria-label="Matrice Impact par Urgence">
          <div className="react-analysis-matrix__corner" /><div className="react-analysis-matrix__column">Faible</div><div className="react-analysis-matrix__column">Moyenne</div><div className="react-analysis-matrix__column">Forte</div>
          {levels.map((impact) => [<div className="react-analysis-matrix__row" key={`${impact}-label`}>{labels[impact]}</div>, ...['low', 'medium', 'high'].map((urgency) => {
            const items = matrix.items.filter((item) => item.impact === impact && item.urgency === urgency);
            return <div className={`react-analysis-matrix__cell react-analysis-matrix__cell--${impact}-${urgency}`} role="cell" key={`${impact}-${urgency}`}>{items.length ? items.map((item) => <button type="button" title={`Afficher le détail de ${item.id} : ${item.title}`} aria-label={`Afficher le détail de ${item.id} : ${item.title}`} onClick={() => onOpenItem(item)} className={`react-analysis-matrix__item react-analysis-matrix__item--${item.kind}`} key={`${item.kind}-${item.id}`}><AppIcon name={item.kind === 'bug' ? 'bug' : 'blocked'} size={13} />{item.id}</button>) : <small>Aucun</small>}</div>;
          })])}
          <div className="react-analysis-matrix__axis">Impact ↑ · Urgence →</div>
        </div>
      )}
      {matrix.available && <div className="react-analysis-matrix-legend"><span><i className="bug" />Bug ouvert</span><span><i className="ticket" />Ticket bloqué</span><small>{matrix.items.length} élément{matrix.items.length > 1 ? 's' : ''} priorisé{matrix.items.length > 1 ? 's' : ''} · cliquez pour consulter</small></div>}
    </section>
  );
}

export default ImpactUrgencyMatrix;
