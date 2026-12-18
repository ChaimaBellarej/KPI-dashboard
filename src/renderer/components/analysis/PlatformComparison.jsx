import AppIcon from '../AppIcon';
import { analysisEyebrow, analysisSection, analysisSectionCopy, analysisSectionHeader, analysisSectionTitle } from './analysisClasses';

const statusBadge = 'px-[7px] py-[5px] rounded-[7px] text-badge transition-colors duration-[180ms]';
const statusTones = Object.freeze({
  stable: 'bg-brand-soft text-[#397708]',
  warning: 'bg-[#fff4df] text-[#a5650e]',
  critical: 'bg-[#ffeded] text-[#b64040]',
  unavailable: 'bg-[#f1f3ef] text-muted',
});
const platformCard = 'react-analysis-platform min-w-0 p-[12px] border border-border rounded-[13px] bg-[#fbfcfa]';
const platformIconTones = Object.freeze({
  web: 'bg-[#edf4ff] text-[#3973c8]',
  mobile: 'bg-[#f3eefc] text-[#7551b4]',
});

function PlatformComparison({ platforms, activeScope }) {
  return (
    <section className={analysisSection} aria-labelledby="react-analysis-platform-title">
      <header className={analysisSectionHeader}><div><span className={analysisEyebrow}>{activeScope === 'All' ? 'Comparaison' : 'Périmètre actif'}</span><h2 className={analysisSectionTitle} id="react-analysis-platform-title">{activeScope === 'All' ? 'Web / Mobile' : activeScope}</h2></div><p className={analysisSectionCopy}>Les écarts utiles pour décider où agir.</p></header>
      <div className="react-analysis-platform-grid mt-[12px] grid grid-cols-2 gap-[9px] max-[700px]:grid-cols-1">{platforms.map((platform) => {
        const tone = platform.status.tone === 'danger' ? 'critical' : platform.status.tone === 'warning' ? 'warning' : platform.status.tone === 'neutral' ? 'unavailable' : 'stable';
        const platformKey = platform.label.toLowerCase();
        const metric = (value, suffix = '') => (value === null || value === undefined ? '—' : `${value}${suffix}`);
        return <article className={`${platformCard} react-analysis-platform--${platformKey}`} key={platform.label}><header className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-compact"><span className={`size-8 grid place-items-center rounded-compact ${platformIconTones[platformKey] || platformIconTones.web}`}><AppIcon name={platformKey} size={18} /></span><div><small className="text-subtle text-small">Périmètre</small><h3 className="mt-0.5 mb-0 text-card-title">{platform.label}</h3></div><strong className={`${statusBadge} ${statusTones[tone]}`}>Fiabilité : {platform.status.label}</strong></header><div className="react-analysis-platform__score mt-[11px] grid grid-cols-[auto_minmax(60px,1fr)] items-center gap-[9px]"><strong className="text-[18px]">{metric(platform.completion, ' %')}</strong>{platform.completion !== null && <progress className="h-[7px] w-full accent-brand" max="100" value={platform.completion}>{platform.completion} %</progress>}</div><dl className="mt-[11px] mb-0 grid grid-cols-3 gap-px overflow-hidden border border-border rounded-compact bg-border max-[900px]:grid-cols-2 max-[480px]:grid-cols-1">{[['Fiabilité', metric(platform.reliability, ' %')], [platform.qualityLabel || 'Qualité', metric(platform.quality, ' %')], ['Points livrés', metric(platform.delivered)], ['Points restants', metric(platform.remaining)], ['Blocages', platform.blockedTickets], ['Bugs ouverts', platform.openBugs]].map(([label, value]) => <div className="min-w-0 bg-surface p-compact" key={label}><dt className="text-muted text-small">{label}</dt><dd className="mt-[3px] mb-0 text-secondary font-[750] [overflow-wrap:anywhere]">{value}</dd></div>)}</dl></article>;
      })}</div>
    </section>
  );
}

export default PlatformComparison;
