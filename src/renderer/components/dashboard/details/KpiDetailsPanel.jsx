import { useEffect, useRef } from 'react';
import AppIcon from '../../AppIcon';

const statusBadge = 'px-compact py-[4px] rounded-pill text-badge font-[750] not-italic whitespace-nowrap transition-colors duration-[180ms]';
const statusTones = Object.freeze({
  positive: 'bg-brand-soft text-[#3e7d0b]',
  warning: 'bg-[#fff4df] text-[#99600a]',
  danger: 'bg-[#fff0f0] text-[#c14343]',
  neutral: 'bg-[#f3f5f1] text-muted',
});
import KpiVariation from '../KpiVariation';

function KpiDetailsPanel({ card, onClose }) {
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
    <div className="react-kpi-details-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="react-kpi-details" role="dialog" aria-modal="true" aria-labelledby="react-kpi-details-title">
        <header>
          <div><span className={`react-kpi-card__icon react-kpi-card__icon--${card.tone}`}><AppIcon name={card.icon} size={18} /></span><strong>Lecture de l’indicateur</strong></div>
          <button ref={closeRef} type="button" aria-label="Fermer" onClick={onClose}><AppIcon name="close" size={18} /></button>
        </header>
        <div className="react-kpi-details__content">
          <div className="react-kpi-details__value">
            <span id="react-kpi-details-title">{card.label}</span>
            <strong>{card.value}{card.unit && <small> {card.unit}</small>}</strong>
            <div className="react-kpi-details__badges"><i className={`${statusBadge} ${statusTones[card.details.state.tone] || statusTones.neutral}`}>{card.details.state.label}</i>
            <KpiVariation variation={card.variation} /></div>
          </div>
          <p className="react-kpi-details__explanation">{card.details.explanation}</p>
          <dl>{card.details.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <section><span className={`react-kpi-details__icon react-kpi-card__icon--${card.tone}`}><AppIcon name="lightbulb" size={16} /></span><div><strong>Cause principale</strong><p>{card.details.cause}</p></div></section>
          <section><span className={`react-kpi-details__icon react-kpi-card__icon--${card.tone}`}><AppIcon name="info" size={16} /></span><div><strong>Méthode de calcul</strong><p>{card.details.formula}</p></div></section>
          <section className="action"><span className="react-kpi-details__icon react-kpi-card__icon--green"><AppIcon name="target" size={16} /></span><div><strong>Décision recommandée</strong><p>{card.details.action}</p></div></section>
        </div>
      </section>
    </div>
  );
}

export default KpiDetailsPanel;
