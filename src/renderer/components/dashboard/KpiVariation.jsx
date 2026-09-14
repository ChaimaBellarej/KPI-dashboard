function KpiVariation({ variation }) {
  const value = variation || { available: false, tone: 'neutral', label: 'Pas de comparaison disponible' };
  const symbol = !value.available || value.delta === 0 ? '—' : value.delta > 0 ? '↑' : '↓';
  return (
    <span className={`react-kpi-variation react-kpi-variation--${value.tone}`}>
      <i aria-hidden="true">{symbol}</i>
      {value.label}
    </span>
  );
}

export default KpiVariation;
