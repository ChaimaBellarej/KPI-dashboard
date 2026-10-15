const variationBadge = 'w-fit max-w-full inline-flex items-center gap-[4px] mt-[7px] px-[6px] py-[3px] rounded-[7px] text-[8.5px] font-bold leading-[1.3] transition-[color,opacity] duration-[180ms]';
const variationTones = Object.freeze({
  positive: 'bg-brand-soft text-[#397607]',
  negative: 'bg-[#ffeded] text-[#b64040]',
  neutral: 'bg-[#f3f5f1] text-muted',
});

function KpiVariation({ variation }) {
  const value = variation || { available: false, tone: 'neutral', label: 'Pas de comparaison disponible' };
  const symbol = !value.available || value.delta === 0 ? '—' : value.delta > 0 ? '↑' : '↓';
  return (
    <span className={`${variationBadge} ${variationTones[value.tone] || variationTones.neutral}`}>
      <i className="shrink-0 not-italic" aria-hidden="true">{symbol}</i>
      {value.label}
    </span>
  );
}

export default KpiVariation;
