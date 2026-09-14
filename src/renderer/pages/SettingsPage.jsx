import AppIcon from '../components/AppIcon';
import SettingsStatus from '../components/settings/SettingsStatus';
import ThresholdForm from '../components/settings/ThresholdForm';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useKpiSettings from '../hooks/useKpiSettings';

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
    <aside className="react-settings-summary">
      <span>Lecture actuelle</span><h2>Règles actives</h2>
      <div>{rules.map(([tone, label, value]) => <p key={label}><i className={tone} /><span>{label}</span><strong>{value}</strong></p>)}</div>
      <section className={unavailable ? 'error' : ''}><AppIcon name={unavailable ? 'alert' : 'info'} size={16} /><p>{realMode ? unavailable ? 'SQL Server est temporairement indisponible. Aucune sauvegarde locale de remplacement ne sera créée.' : `Paramètres versionnés dans SQL Server pour ${persistence.projectKey || 'le projet actif'}.` : 'Paramètres enregistrés localement sur cet appareil.'}</p></section>
    </aside>
  );
}

function SettingsPage() {
  const { data, error, loading, reload } = useSharedDashboardData();
  const settings = useKpiSettings(data);

  if (loading || settings.loading || !settings.draft || !settings.saved) return <section className="react-settings-state" role="status"><span className="react-spinner" /><div><h2>Chargement des paramètres</h2><p>Lecture des seuils KPI actifs.</p></div></section>;
  if (error) return <section className="react-settings-state" role="alert"><div><h2>Paramètres indisponibles</h2><p>{error}</p></div><button type="button" onClick={reload}>Réessayer</button></section>;

  return (
    <section className="react-settings-page animate-page-enter">
      <header className="react-settings-banner"><div><span>Configuration</span><h1>Seuils de pilotage</h1><p>Adaptez les règles qui qualifient la santé du sprint et la charge de l’équipe.</p></div><span><AppIcon name="sliders" size={21} /></span></header>
      <div className="react-settings-layout"><ThresholdForm settings={settings} /><RulesSummary thresholds={settings.saved} persistence={settings.persistence} /></div>
      <SettingsStatus status={settings.status} />
    </section>
  );
}

export default SettingsPage;
