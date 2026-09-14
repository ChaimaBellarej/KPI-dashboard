import AppIcon from '../../AppIcon';

function PlatformChart({ platforms }) {
  return (
    <article className="react-chart-card">
      <header className="react-chart-card__heading">
        <div><span>Story points</span><h3>{platforms.length > 1 ? 'Avancement Web / Mobile' : `Avancement ${platforms[0]?.name || ''}`}</h3></div>
        <div className="react-platform-legend" aria-label="Légende des plateformes">
          {platforms.map((platform) => <span className={`is-${platform.name.toLowerCase()}`} key={platform.name}><i />{platform.name}</span>)}
        </div>
      </header>
      <div className="react-platform-chart">
        {platforms.map((platform) => {
          const hasData = platform.totalTickets > 0 || platform.plannedStoryPoints > 0;
          return (
            <div className={`react-platform-row is-${platform.name.toLowerCase()}${hasData ? '' : ' is-empty'}`} key={platform.name}>
              <div>
                <span><AppIcon name={platform.name === 'Web' ? 'web' : 'mobile'} size={15} />{platform.name}</span>
                <strong>{platform.completionRate} %</strong>
              </div>
              <progress max="100" value={platform.completionRate}>{platform.completionRate} %</progress>
              <small>{hasData
                ? `${platform.deliveredStoryPoints} / ${platform.plannedStoryPoints} points livrés`
                : `Aucune donnée ${platform.name}`}</small>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default PlatformChart;
