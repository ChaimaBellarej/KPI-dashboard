import { useEffect, useRef } from 'react';
import AppIcon from '../AppIcon';

const levelLabels = Object.freeze({ high: 'Forte', medium: 'Moyenne', low: 'Faible' });

function AnalysisDetailsDialog({ detail, contextLabel, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="react-alert-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="react-alert-dialog react-analysis-details" role="dialog" aria-modal="true" aria-labelledby="react-analysis-details-title">
        <header>
          <div><span className="react-alert-card__icon"><AppIcon name={detail.type === 'matrix' ? 'target' : detail.alert?.iconName || 'alert'} size={19} /></span><strong>{detail.eyebrow}</strong></div>
          <button ref={closeRef} type="button" aria-label="Fermer le détail" onClick={onClose}><AppIcon name="close" size={18} /></button>
        </header>
        <div className="react-alert-dialog__content">
          <div className="react-alert-dialog__heading">
            {detail.alert && <span className={`react-alert-severity react-alert-severity--${detail.alert.tone}`}>{detail.alert.toneLabel}</span>}
            <small>{contextLabel}</small>
            <h2 id="react-analysis-details-title">{detail.title}</h2>
          </div>

          {detail.alert && <dl><div><dt>Responsable</dt><dd>{detail.alert.owner || '—'}</dd></div><div><dt>Échéance</dt><dd>{detail.alert.deadline || '—'}</dd></div><div><dt>Périmètre</dt><dd>{detail.alert.scope || '—'}</dd></div></dl>}
          {detail.type === 'matrix' && <dl><div><dt>Impact</dt><dd>{levelLabels[detail.impact] || '—'}</dd></div><div><dt>Urgence</dt><dd>{levelLabels[detail.urgency] || '—'}</dd></div><div><dt>Éléments liés</dt><dd>{detail.items.length}</dd></div></dl>}

          {detail.alert && <div className="react-analysis-details__alert"><section><AppIcon name="info" size={17} /><div><strong>Cause identifiée</strong><p>{detail.alert.cause || 'Indisponible'}</p></div></section><section className="impact"><AppIcon name="alert" size={17} /><div><strong>Impact sur le sprint</strong><p>{detail.alert.impact || 'Indisponible'}</p></div></section><section className="action"><AppIcon name="target" size={17} /><div><strong>Action recommandée</strong><p>{detail.alert.action || 'Indisponible'}</p></div></section></div>}

          <section className="react-analysis-details__items" aria-label="Éléments concernés">
            <header><div><span>Données disponibles</span><h3>Éléments concernés</h3></div><strong>{detail.items.length}</strong></header>
            {detail.items.length ? detail.items.map((item) => (
              <article className={`react-analysis-details__item react-analysis-details__item--${item.tone}`} key={`${item.kind}-${item.id}`}>
                <div><span>{item.kind}</span><strong>{item.id}</strong></div>
                <h4>{item.title}</h4>
                <p>{item.description || 'Description indisponible.'}</p>
                {item.meta.length > 0 && <footer>{item.meta.map((value, index) => <span key={`${value}-${index}`}>{value}</span>)}</footer>}
                {item.linkedTicket && <small>Ticket lié : {item.linkedTicket}</small>}
                {item.recommendation && <em>{item.recommendation}</em>}
              </article>
            )) : <div className="react-analysis-details__empty"><AppIcon name="info" size={18} /><div><strong>Détail indisponible</strong><p>Aucun élément détaillé ne correspond à cette alerte dans le contexte sélectionné.</p></div></div>}
          </section>
        </div>
      </section>
    </div>
  );
}

export default AnalysisDetailsDialog;
