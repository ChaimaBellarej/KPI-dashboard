import AppIcon from '../AppIcon';

function PlatformComparison({ platforms, activeScope }) {
  return (
    <section className="react-analysis-section" aria-labelledby="react-analysis-platform-title">
      <header><div><span>{activeScope === 'All' ? 'Comparaison' : 'Périmètre actif'}</span><h2 id="react-analysis-platform-title">{activeScope === 'All' ? 'Web / Mobile' : activeScope}</h2></div><p>Les écarts utiles pour décider où agir.</p></header>
      <div className="react-analysis-platform-grid">{platforms.map((platform) => {
        const tone = platform.status.tone === 'danger' ? 'critical' : platform.status.tone === 'warning' ? 'warning' : 'stable';
        return <article className={`react-analysis-platform react-analysis-platform--${platform.label.toLowerCase()}`} key={platform.label}><header><span><AppIcon name={platform.label.toLowerCase()} size={18} /></span><div><small>Périmètre</small><h3>{platform.label}</h3></div><strong className={tone}>{platform.status.label}</strong></header><div className="react-analysis-platform__score"><strong>{platform.completion} %</strong><progress max="100" value={platform.completion}>{platform.completion} %</progress></div><dl><div><dt>Fiabilité</dt><dd>{platform.reliability} %</dd></div><div><dt>Qualité</dt><dd>{platform.quality} %</dd></div><div><dt>Points livrés</dt><dd>{platform.delivered}</dd></div><div><dt>Points restants</dt><dd>{platform.remaining}</dd></div><div><dt>Blocages</dt><dd>{platform.blockedTickets}</dd></div><div><dt>Bugs ouverts</dt><dd>{platform.openBugs}</dd></div></dl></article>;
      })}</div>
    </section>
  );
}

export default PlatformComparison;
