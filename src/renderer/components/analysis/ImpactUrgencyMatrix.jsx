import { useMemo, useState } from 'react';
import AppIcon from '../AppIcon';
import { analysisEyebrow, analysisSection, analysisSectionCopy, analysisSectionHeader, analysisSectionTitle, analysisUnavailable } from './analysisClasses';

const levels = Object.freeze(['high', 'medium', 'low']);
const urgencies = Object.freeze(['low', 'medium', 'high']);
const labels = Object.freeze({ high: 'Fort', medium: 'Moyen', low: 'Faible' });
const urgencyLabels = Object.freeze({ high: 'Forte', medium: 'Moyenne', low: 'Faible' });
const score = Object.freeze({ high: 2, medium: 1, low: 0 });
const priorities = Object.freeze([
  Object.freeze({ id: 'immediate', label: 'Immédiat' }),
  Object.freeze({ id: 'priority', label: 'Prioritaire' }),
  Object.freeze({ id: 'plan', label: 'À planifier' }),
]);

function getPriority(item) {
  if (item.impact === 'high' && item.urgency === 'high') return 0;
  if (item.impact === 'high' || item.urgency === 'high') return 1;
  return 2;
}

function getCellTone(impact, urgency) {
  if (impact === 'high' && urgency === 'high') return 'immediate';
  if (impact === 'high' || urgency === 'high') return 'priority';
  if (impact === 'medium' && urgency === 'medium') return 'medium';
  return 'low';
}

function ImpactUrgencyMatrix({ matrix, selectionLabel, onOpenItem }) {
  const [selectedCell, setSelectedCell] = useState(null);
  const sortedItems = useMemo(() => [...matrix.items].sort((left, right) => (
    getPriority(left) - getPriority(right)
    || (score[right.impact] + score[right.urgency]) - (score[left.impact] + score[left.urgency])
    || score[right.impact] - score[left.impact]
  )), [matrix.items]);
  const visibleItems = selectedCell
    ? sortedItems.filter((item) => item.impact === selectedCell.impact && item.urgency === selectedCell.urgency)
    : sortedItems;
  const visibleCount = visibleItems.length;

  function toggleCell(impact, urgency) {
    setSelectedCell((current) => (current?.impact === impact && current?.urgency === urgency ? null : { impact, urgency }));
  }

  return (
    <section className={analysisSection} aria-labelledby="react-analysis-matrix-title">
      <header className={analysisSectionHeader}><div><span className={analysisEyebrow}>Priorisation</span><h2 className={analysisSectionTitle} id="react-analysis-matrix-title">Matrice Impact × Urgence</h2></div><p className={analysisSectionCopy}>Les éléments en haut à droite nécessitent une action immédiate.</p></header>
      {!matrix.available ? <div className={`react-analysis-unavailable ${analysisUnavailable}`}><AppIcon name="info" size={18} /><div><strong>Matrice détaillée indisponible</strong><p>Les tickets et bugs détaillés ne sont pas disponibles pour {selectionLabel}.</p></div></div> : (
        <div className="react-impact">
          <div className="react-impact__matrix">
            <div className="react-impact__grid" role="group" aria-label="Matrice Impact par Urgence">
              {levels.map((impact) => [
                <span className="react-impact__row-label" key={`${impact}-label`}>{labels[impact]}</span>,
                ...urgencies.map((urgency) => {
                  const count = matrix.items.filter((item) => item.impact === impact && item.urgency === urgency).length;
                  const active = selectedCell?.impact === impact && selectedCell?.urgency === urgency;
                  return (
                    <button
                      className={`react-impact__cell react-impact__cell--${getCellTone(impact, urgency)}${active ? ' is-active' : ''}`}
                      type="button"
                      disabled={!count}
                      aria-pressed={active}
                      aria-label={`Impact ${labels[impact]}, urgence ${urgencyLabels[urgency]} : ${count} élément${count > 1 ? 's' : ''}`}
                      onClick={() => toggleCell(impact, urgency)}
                      key={`${impact}-${urgency}`}
                    >{count || ''}</button>
                  );
                }),
              ])}
              <span />
              {urgencies.map((urgency) => <span className="react-impact__col-label" key={urgency}>{urgencyLabels[urgency]}</span>)}
            </div>
            <small className="react-impact__axis">Impact ↑ · Urgence →</small>
          </div>

          <div className="react-impact__list">
            <div className="react-impact__list-head">
              <strong>{visibleCount} élément{visibleCount > 1 ? 's' : ''} priorisé{visibleCount > 1 ? 's' : ''}</strong>
              {selectedCell
                ? <button type="button" onClick={() => setSelectedCell(null)}>Impact {labels[selectedCell.impact]} · Urgence {urgencyLabels[selectedCell.urgency]} ×</button>
                : <small>Cliquez pour consulter</small>}
            </div>
            {visibleCount === 0 && <p className="react-impact__empty">Aucun élément à prioriser.</p>}
            {visibleItems.map((item) => {
              const priority = priorities[getPriority(item)];
              const assignee = item.data?.assignee;
              return (
                <button
                  className="react-impact__item"
                  type="button"
                  title={`Afficher le détail de ${item.id} : ${item.title}`}
                  aria-label={`Afficher le détail de ${item.id} : ${item.title}`}
                  onClick={() => onOpenItem(item)}
                  key={`${item.kind}-${item.id}`}
                >
                  <span className={`react-impact__tag react-impact__tag--${priority.id}`}>{priority.label}</span>
                  <span className="react-impact__main">
                    <strong>{item.id} · {item.title}</strong>
                    <small>{item.kind === 'bug' ? 'Bug ouvert' : 'Ticket bloqué'} · {assignee || 'Non assigné'}</small>
                  </span>
                  <span className="react-impact__levels">Impact {labels[item.impact]} · Urgence {urgencyLabels[item.urgency]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default ImpactUrgencyMatrix;
