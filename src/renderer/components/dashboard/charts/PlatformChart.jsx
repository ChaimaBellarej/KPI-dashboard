import AppIcon from '../../AppIcon';
import {
  chartCardClass,
  chartEyebrowClass,
  chartHeadingClass,
  chartTitleClass,
} from './chartClasses';

const platformTones = Object.freeze({
  Web: {
    label: 'text-[#2563b8]',
    dot: 'bg-[#3b82f6]',
  },
  Mobile: {
    label: 'text-[#7145b6]',
    dot: 'bg-[#835ac7]',
  },
});

function PlatformChart({ platforms }) {
  return (
    <article className={chartCardClass}>
      <header className={chartHeadingClass}>
        <div><span className={chartEyebrowClass}>Story points</span><h3 className={chartTitleClass}>{platforms.length > 1 ? 'Avancement Web / Mobile' : `Avancement ${platforms[0]?.name || ''}`}</h3></div>
        <div className="react-platform-legend inline-flex items-center gap-[9px]" aria-label="Légende des plateformes">
          {platforms.map((platform) => {
            const tone = platformTones[platform.name] || platformTones.Web;
            return <span className="inline-flex items-center gap-[5px] text-muted text-[8.5px] font-[650] tracking-normal normal-case" key={platform.name}><i className={`size-[7px] shrink-0 rounded-full ${tone.dot}`} />{platform.name}</span>;
          })}
        </div>
      </header>
      <div className="react-platform-chart mt-panel grid gap-5">
        {platforms.map((platform) => {
          const storyPointsAvailable = platform.completionRate !== null && platform.completionRate !== undefined;
          const hasData = platform.totalTickets > 0;
          const tone = platformTones[platform.name] || platformTones.Web;
          return (
            <div className={`react-platform-row is-${platform.name.toLowerCase()}${hasData ? '' : ' is-empty'}`} key={platform.name}>
              <div className="flex items-center justify-between gap-control">
                <span className={`inline-flex items-center gap-[6px] text-label font-[750] ${tone.label}`}><AppIcon name={platform.name === 'Web' ? 'web' : 'mobile'} size={15} />{platform.name}</span>
                <strong className="text-body">{storyPointsAvailable ? `${platform.completionRate} %` : '—'}</strong>
              </div>
              {storyPointsAvailable && <progress className={`mt-2 mb-[5px] h-2 w-full overflow-hidden rounded-pill border-0 bg-[#edf0ea] appearance-none ${hasData ? '' : 'opacity-55'}`} max="100" value={platform.completionRate}>{platform.completionRate} %</progress>}
              <small className={`${hasData ? 'text-muted' : 'text-subtle'} text-[9px]`}>{hasData
                ? storyPointsAvailable
                  ? `${platform.deliveredStoryPoints} / ${platform.plannedStoryPoints} points livrés`
                  : 'Story Points indisponibles'
                : `Aucune donnée ${platform.name}`}</small>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default PlatformChart;
