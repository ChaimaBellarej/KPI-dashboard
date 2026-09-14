const dimensions = Object.freeze({ width: 640, height: 180, left: 44, right: 14, top: 14, bottom: 30 });

function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
    .format(new Date(`${value}T00:00:00Z`));
}

function BurndownChart({ burndown, scope }) {
  const { width, height, left, right, top, bottom } = dimensions;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const pointsForScale = [...burndown.actual, ...burndown.ideal];
  const maximum = Math.max(
    ...pointsForScale.map((point) => Number(point.remaining || 0)),
    ...burndown.actual.map((point) => Number(point.planned || 0)),
    1,
  );
  const isReal = burndown.mode === 'real';
  const datedPoints = isReal
    ? pointsForScale.map((point) => new Date(`${point.date}T00:00:00Z`).getTime())
    : [];
  const minimumDate = datedPoints.length ? Math.min(...datedPoints) : 0;
  const maximumDate = datedPoints.length ? Math.max(...datedPoints) : 0;
  const timeSpan = Math.max(maximumDate - minimumDate, 1);
  const toX = (point, index, length) => isReal
    ? left + (((new Date(`${point.date}T00:00:00Z`).getTime() - minimumDate) / timeSpan) * chartWidth)
    : left + ((index / Math.max(length - 1, 1)) * chartWidth);
  const toY = (value) => top + chartHeight - ((Number(value) / maximum) * chartHeight);
  const polyline = (points) => points.map((point, index) => `${toX(point, index, points.length)},${toY(point.remaining)}`).join(' ');
  const grid = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    value: Math.round(maximum * ratio),
    y: toY(maximum * ratio),
  }));
  const actualLabel = isReal
    ? scope === 'All' ? 'Reste réel' : `Reste réel · ${scope}`
    : scope === 'All' ? 'Reste réel' : `Reste estimé · ${scope}`;
  const lastRemaining = burndown.actual.at(-1).remaining;

  return (
    <div className="react-burndown-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Burndown ${scope === 'All' ? 'global' : scope}`}>
        <g className="react-burndown-grid">
          {grid.map((line, index) => <g key={`${line.value}-${index}`}><line x1={left} y1={line.y} x2={width - right} y2={line.y} /><text x={left - 9} y={line.y + 4}>{line.value}</text></g>)}
        </g>
        {burndown.ideal.length >= 2 && <polyline className="react-burndown-ideal" points={polyline(burndown.ideal)}><title>Trajectoire idéale</title></polyline>}
        <polyline className="react-burndown-actual" points={polyline(burndown.actual)}><title>{actualLabel}</title></polyline>
        {burndown.actual.map((point, index) => (
          <circle
            className="react-burndown-point"
            cx={toX(point, index, burndown.actual.length)}
            cy={toY(point.remaining)}
            r="3"
            key={`${point.date || point.label}-${index}`}
          >
            <title>{isReal ? formatDate(point.date) : point.label} : {point.remaining} points restants</title>
          </circle>
        ))}
        {burndown.actual.map((point, index) => (index % 2 === 0 || index === burndown.actual.length - 1) && (
          <text
            className="react-burndown-axis-label"
            x={toX(point, index, burndown.actual.length)}
            y={height - 10}
            key={`label-${point.date || point.label}-${index}`}
          >
            {isReal ? formatDate(point.date) : point.label}
          </text>
        ))}
      </svg>
      <div className="react-burndown-legend">
        <span className="is-actual"><i />{actualLabel}</span>
        {burndown.ideal.length >= 2 && <span className="is-ideal"><i />Trajectoire idéale</span>}
        <strong className={lastRemaining > 0 ? 'is-warning' : 'is-stable'}>{lastRemaining} points restants</strong>
      </div>
    </div>
  );
}

export default BurndownChart;
