import AppIcon from '../components/AppIcon';
import SettingsStatus from '../components/settings/SettingsStatus';
import ThresholdForm from '../components/settings/ThresholdForm';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useKpiSettings from '../hooks/useKpiSettings';

const retryButton = 'tw-button px-[11px] py-compact border border-border rounded-compact bg-surface font-sans text-foreground text-button font-[750] cursor-pointer';
const statePanel = 'min-h-[260px] flex items-center justify-center gap-[14px] p-[28px] border border-border rounded-[18px] bg-surface shadow-[0_8px_24px_rgba(42,55,31,0.03)]';
const stateTitle = 'm-0 text-section-title';
const stateCopy = 'mt-[5px] mb-0 text-muted text-body';
const persistenceMessage = 'mt-[12px] flex items-start gap-compact p-control rounded-control bg-[#f5faef] text-[#52713c] max-[1100px]:self-start [&>svg]:shrink-0 [&>p]:m-0 [&>p]:text-small [&>p]:leading-[1.5]';
const settingsPage = 'max-w-[1220px] grid gap-content mx-auto pb-compact';
const settingsPanel = 'border border-border rounded-[18px] bg-surface shadow-[0_8px_24px_rgba(42,55,31,0.03)]';
const settingsBanner = `${settingsPanel} flex items-center justify-between gap-section px-section py-[17px] max-[700px]:flex-col max-[700px]:items-start`;
const settingsEyebrow = 'text-[#4a8f0d] text-label font-extrabold tracking-[0.08em] uppercase';
const settingsTitle = 'mt-[5px] mb-0 text-page-title tracking-[-0.025em]';
const settingsSubtitle = 'mt-[5px] mb-0 text-muted text-body';
const settingsBannerIcon = 'w-[42px] h-[42px] shrink-0 grid place-items-center rounded-[12px] bg-brand-soft text-[#397708] max-[700px]:hidden';
const settingsLayout = 'grid grid-cols-[minmax(0,1fr)_275px] items-start gap-content max-[1100px]:grid-cols-1';
const summaryPanel = `${settingsPanel} p-[15px] max-[1100px]:grid max-[1100px]:grid-cols-[minmax(180px,0.7fr)_minmax(0,1.3fr)] max-[1100px]:gap-[12px] max-[700px]:block`;
const summaryTitle = 'mt-[3px] mb-0 text-section-title';
const summaryRules = 'mt-[12px] grid max-[1100px]:col-start-2 max-[1100px]:row-start-1 max-[1100px]:row-span-3 max-[1100px]:mt-0 max-[700px]:mt-[12px]';
const summaryRule = 'm-0 grid grid-cols-[7px_minmax(0,1fr)_auto] items-center gap-[7px] py-compact border-b border-[#edf0e9] last:border-b-0';
const ruleDotTones = Object.freeze({
  danger: 'bg-danger',
  success: 'bg-brand',
  warning: 'bg-[#f59e0b]',
});

function RulesSummary({ thresholds, persistence }) {
  const rules = [
    ['danger', 'Risque de complétion', `< ${thresholds.completion.riskBelow} %`],
    ['success', 'Objectif de complétion', `≥ ${thresholds.completion.targetAt} %`],
    ['warning', 'Blocage critique', `> ${thresholds.blockage.criticalAbove} %`],
    ['danger', 'Fiabilité critique', `< ${thresholds.reliability.criticalBelow} %`],
    ['success', 'Fiabilité stable', `≥ ${thresholds.reliability.stableAt} %`],
    ['danger', 'Qualité critique', `< ${thresholds.quality.riskBelow} %`],
    ['success', 'Objectif de qualité', `≥ ${thresholds.quality.targetAt} %`],
    ['danger', 'Surcharge', `> ${thresholds.load.overloadedAbove} %`],
  ];
  const realMode = persistence.mode === 'real';
  const unavailable = realMode && persistence.status === 'error';
  return (
    <aside className={summaryPanel}>
      <span className={settingsEyebrow}>Lecture actuelle</span><h2 className={summaryTitle}>Règles actives</h2>
      <div className={summaryRules}>{rules.map(([tone, label, value]) => <p className={summaryRule} key={label}><i className={`w-[6px] h-[6px] rounded-full ${ruleDotTones[tone]}`} /><span className="text-muted text-secondary">{label}</span><strong className="text-secondary">{value}</strong></p>)}</div>
      <section className={`${persistenceMessage} ${unavailable ? 'bg-[#ffeded] text-[#b64040]' : ''}`}><AppIcon name={unavailable ? 'alert' : 'info'} size={16} /><p>{realMode ? unavailable ? 'SQL Server est temporairement indisponible. Aucune sauvegarde locale de remplacement ne sera créée.' : `Paramètres versionnés dans SQL Server pour ${persistence.projectKey || 'le projet actif'}.` : 'Paramètres enregistrés localement sur cet appareil.'}</p></section>
    </aside>
  );
}

function SettingsPage() {
  const { data, error, loading, reload } = useSharedDashboardData();
  const settings = useKpiSettings(data);

  if (loading || settings.loading || !settings.draft || !settings.saved) return <section className={statePanel} role="status"><span className="react-spinner" /><div><h2 className={stateTitle}>Chargement des paramètres</h2><p className={stateCopy}>Lecture des seuils KPI actifs.</p></div></section>;
  if (error) return <section className={statePanel} role="alert"><div><h2 className={stateTitle}>Paramètres indisponibles</h2><p className={stateCopy}>{error}</p></div><button className={retryButton} type="button" onClick={reload}>Réessayer</button></section>;

  return (
    <section className={`${settingsPage} animate-page-enter`}>
      <header className={settingsBanner}><div><span className={settingsEyebrow}>Configuration</span><h1 className={settingsTitle}>Seuils de pilotage</h1><p className={settingsSubtitle}>Adaptez les règles qui qualifient la santé du sprint et la charge de l’équipe.</p></div><span className={settingsBannerIcon}><AppIcon name="sliders" size={21} /></span></header>
      <div className={settingsLayout}><ThresholdForm settings={settings} /><RulesSummary thresholds={settings.saved} persistence={settings.persistence} /></div>
      <SettingsStatus status={settings.status} />
    </section>
  );
}

export default SettingsPage;
