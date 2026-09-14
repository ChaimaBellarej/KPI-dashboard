const layouts = Object.freeze({
  dashboard: Object.freeze({ cards: 6, panels: 3, showContext: true }),
  kpi: Object.freeze({ cards: 6, panels: 0, showContext: false }),
  team: Object.freeze({ cards: 4, panels: 3, showContext: true }),
  analysis: Object.freeze({ cards: 4, panels: 4, showContext: true }),
});

function SkeletonBlock({ className = '' }) {
  return <span className={`react-skeleton-block ${className}`} />;
}

function LoadingSkeleton({ variant = 'dashboard', label = 'Chargement en cours' }) {
  const layout = layouts[variant] || layouts.dashboard;

  return (
    <section className={`react-page-skeleton react-page-skeleton--${variant}`} role="status" aria-label={label}>
      <span className="react-sr-only">{label}</span>
      {layout.showContext && (
        <div className="react-skeleton-panel react-skeleton-panel--context" aria-hidden="true">
          <div className="react-skeleton-heading"><SkeletonBlock className="is-short" /><SkeletonBlock className="is-title" /></div>
          <div className="react-skeleton-filters">{[0, 1, 2].map((item) => <SkeletonBlock className="is-control" key={item} />)}</div>
        </div>
      )}
      <div className="react-skeleton-card-grid" aria-hidden="true">
        {Array.from({ length: layout.cards }, (_, index) => (
          <div className="react-skeleton-card" key={index}>
            <SkeletonBlock className="is-icon" />
            <SkeletonBlock className="is-label" />
            <SkeletonBlock className="is-value" />
            <SkeletonBlock className="is-caption" />
          </div>
        ))}
      </div>
      {layout.panels > 0 && (
        <div className="react-skeleton-panel-grid" aria-hidden="true">
          {Array.from({ length: layout.panels }, (_, index) => (
            <div className="react-skeleton-panel" key={index}>
              <SkeletonBlock className="is-label" />
              <SkeletonBlock className="is-chart" />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default LoadingSkeleton;
