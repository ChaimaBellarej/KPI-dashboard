import AppIcon from '../AppIcon';
import useCountUp from '../../hooks/useCountUp';
import KpiVariation from './KpiVariation';

const statusBadge = 'px-compact py-[4px] rounded-pill text-badge font-[750] whitespace-nowrap transition-colors duration-[180ms]';
const statusTones = Object.freeze({
  positive: 'bg-brand-soft text-[#3e7d0b]',
  warning: 'bg-[#fff4df] text-[#99600a]',
  danger: 'bg-[#fff0f0] text-[#c14343]',
  neutral: 'bg-[#f3f5f1] text-muted',
});
const cardBase = 'react-kpi-card appearance-none block min-w-0 min-h-[142px] p-4 border rounded-app-card bg-surface text-foreground [font:inherit] text-left cursor-pointer shadow-[0_8px_24px_rgba(42,55,31,0.04)] transition-[transform,border-color,box-shadow] duration-[180ms] ease-out hover:-translate-y-[2px] hover:border-[#d6ddcf] hover:shadow-[0_12px_28px_rgba(42,55,31,0.065)] focus-visible:outline-[3px] focus-visible:outline-[rgba(100,195,9,0.2)] focus-visible:outline-offset-2';
const cardTones = Object.freeze({
  positive: 'border-[#d8ebc8]',
  warning: 'border-[#f1dfbd]',
  danger: 'border-[#f2caca]',
  neutral: 'border-[#e3e7df]',
});

function KpiCard({ card, onOpen }) {
  const animatedValue = useCountUp(card.value, !card.textual);
  return (
    <button
      className={`${cardBase} ${cardTones[card.statusTone] || cardTones.neutral}${card.textual ? ' react-kpi-card--textual' : ''}`}
      type="button"
      aria-label={`${card.label}. Ouvrir le détail de l’indicateur.`}
      onClick={() => onOpen(card.id)}
    >
      <div className="react-kpi-card__head">
        <span className={`react-kpi-card__icon react-kpi-card__icon--${card.tone}`}>
          <AppIcon name={card.icon} size={18} />
        </span>
        <span className={`${statusBadge} ${statusTones[card.statusTone] || statusTones.neutral}`}>{card.status}</span>
      </div>
      <p>{card.label}</p>
      <strong>{animatedValue}{card.unit && <small> {card.unit}</small>}</strong>
      <KpiVariation variation={card.variation} />
      <span className="react-kpi-card__caption">{card.caption}</span>
    </button>
  );
}

export default KpiCard;
