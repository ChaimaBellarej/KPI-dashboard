import useCountUp from '../../hooks/useCountUp';

const cardBase = 'react-kpi-card appearance-none flex flex-col min-w-0 min-h-[142px] p-4 border border-border rounded-app-card bg-surface text-foreground [font:inherit] text-left cursor-pointer shadow-[0_8px_24px_rgba(42,55,31,0.04)] transition-[transform,border-color,box-shadow] duration-[180ms] ease-out hover:-translate-y-[2px] hover:border-[#d6ddcf] hover:shadow-[0_12px_28px_rgba(42,55,31,0.065)] focus-visible:outline-[3px] focus-visible:outline-[rgba(100,195,9,0.2)] focus-visible:outline-offset-2';
const stateStyles = Object.freeze({
  positive: Object.freeze({ dot: 'bg-brand', fill: 'bg-brand', text: 'text-[#3e7d0b]' }),
  neutral: Object.freeze({ dot: 'bg-brand', fill: 'bg-brand', text: 'text-muted' }),
  warning: Object.freeze({ dot: 'bg-[#b97005]', fill: 'bg-[#b97005]', text: 'text-[#99600a]' }),
  danger: Object.freeze({ dot: 'bg-[#d94f4f]', fill: 'bg-[#d94f4f]', text: 'text-[#c14343]' }),
});

function formatTrend(variation) {
  if (!variation?.available) return '—';
  const delta = Number(variation.delta);
  if (delta === 0) return '— Stable';
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Math.abs(delta));
  return `${delta > 0 ? '↑ +' : '↓ −'}${formatted} pts`;
}

function KpiCard({ card, onOpen }) {
  const displayValue = card.value === null || card.value === undefined ? '—' : card.value;
  const animatedValue = useCountUp(displayValue, !card.textual && card.available !== false);
  const state = stateStyles[card.statusTone] || stateStyles.neutral;
  const showState = !card.textual && card.statusTone !== 'neutral' && card.status;
  const gauge = card.gauge;

  return (
    <button
      className={`${cardBase}${card.textual ? ' react-kpi-card--textual' : ''}`}
      type="button"
      aria-label={`${card.label}. Ouvrir le détail de l’indicateur.`}
      onClick={() => onOpen(card.id)}
    >
      <span className="react-kpi-card__top">
        <i className={`react-kpi-card__dot ${state.dot}`} aria-hidden="true" />
        <span className="react-kpi-card__name">{card.label}</span>
        {showState && <span className={`react-kpi-card__state ${state.text}`}>· {card.status}</span>}
      </span>
      <strong>{animatedValue}{card.unit && <small> {card.unit}</small>}</strong>
      {gauge && (
        <span className="react-kpi-card__gauge" aria-hidden="true">
          <span className={`react-kpi-card__gauge-fill ${state.fill}`} style={{ width: `${gauge.fill}%` }} />
          {gauge.marker !== null && <i className="react-kpi-card__gauge-marker" style={{ left: `${gauge.marker}%` }} />}
        </span>
      )}
      <span className="react-kpi-card__foot">
        <span className="react-kpi-card__foot-main">{card.footer || card.caption}</span>
        <span className="react-kpi-card__trend" title={card.variation?.label}>{formatTrend(card.variation)}</span>
      </span>
    </button>
  );
}

export default KpiCard;
