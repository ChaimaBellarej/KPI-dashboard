import AppIcon from '../AppIcon';
import KpiVariation from './KpiVariation';

function KpiCard({ card, onOpen }) {
  return (
    <button
      className={`react-kpi-card react-kpi-card--${card.statusTone}${card.textual ? ' react-kpi-card--textual' : ''}`}
      type="button"
      aria-label={`${card.label}. Ouvrir le détail de l’indicateur.`}
      onClick={() => onOpen(card.id)}
    >
      <div className="react-kpi-card__head">
        <span className={`react-kpi-card__icon react-kpi-card__icon--${card.tone}`}>
          <AppIcon name={card.icon} size={18} />
        </span>
        <span className={`react-kpi-status react-kpi-status--${card.statusTone}`}>{card.status}</span>
      </div>
      <p>{card.label}</p>
      <strong>{card.value}{card.unit && <small> {card.unit}</small>}</strong>
      <KpiVariation variation={card.variation} />
      <span className="react-kpi-card__caption">{card.caption}</span>
    </button>
  );
}

export default KpiCard;
