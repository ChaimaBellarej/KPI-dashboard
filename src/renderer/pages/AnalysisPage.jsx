import { useCallback, useEffect, useState } from 'react';
import AppIcon from '../components/AppIcon';
import LoadingSkeleton from '../components/LoadingSkeleton';
import AnalysisDetailsDialog from '../components/analysis/AnalysisDetailsDialog';
import AnalysisFilters from '../components/analysis/AnalysisFilters';
import AnalysisRecommendations from '../components/analysis/AnalysisRecommendations';
import ImpactUrgencyMatrix from '../components/analysis/ImpactUrgencyMatrix';
import PlatformComparison from '../components/analysis/PlatformComparison';
import RiskSummary from '../components/analysis/RiskSummary';
import SprintComparison from '../components/analysis/SprintComparison';
import SprintAiAnalysis from '../components/analysis/SprintAiAnalysis';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useBurndownData from '../hooks/useBurndownData';
import useDashboardFilters from '../hooks/useDashboardFilters';
import useKpiThresholds from '../hooks/useKpiThresholds';
import useSprintAiAnalysis from '../hooks/useSprintAiAnalysis';
import { buildAnalysisAlertDetail, buildAnalysisMetrics, buildMatrixItemDetail } from '../services/analysisMetrics';
import { calculateDashboardMetrics } from '../services/dashboardMetrics';
import { canEvaluateDashboardContext } from '../services/dashboardAlerts';

const retryButton = 'tw-button px-[11px] py-compact border border-border rounded-compact bg-surface font-sans text-foreground text-button font-[750] cursor-pointer';
const sourceBadge = 'shrink-0 px-[9px] py-[7px] border border-[#d4e7c4] rounded-compact bg-[#f5faef] text-[#397708] text-badge transition-colors duration-[180ms] max-[700px]:self-start';
const statePanel = 'min-h-[260px] flex items-center justify-center gap-[14px] p-[28px] border border-border rounded-app-panel bg-surface shadow-app-panel';
const stateIcon = 'size-10 grid place-items-center shrink-0 rounded-[12px] bg-brand-soft text-[#397708] text-[0] tracking-normal';
const errorIcon = 'bg-[#fff0f0] text-[#c14343]';
const stateTitle = 'm-0 text-section-title';
const stateCopy = 'mt-[5px] mb-0 text-muted text-body';

function AnalysisPage() {
  const [activeDetail, setActiveDetail] = useState(null);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const { data, error, loading, reload } = useSharedDashboardData();
  const filters = useDashboardFilters(data);
  const thresholdState = useKpiThresholds(data);
  let dashboardMetrics = null;
  let calculationError = false;
  if (data?.epics.length && data?.sprints.length) {
    try {
      dashboardMetrics = calculateDashboardMetrics(data, filters.context);
    } catch {
      calculationError = true;
    }
  }
  const historyState = useBurndownData(data, filters.context, dashboardMetrics);
  const contextKey = `${filters.context.epicId || ''}|${filters.context.sprintIds.join(',')}|${filters.context.scope}`;

  useEffect(() => {
    setActiveDetail(null);
    setAiDrawerOpen(false);
  }, [contextKey, data]);
  let analysis = null;
  if (dashboardMetrics && !calculationError) {
    try {
      analysis = buildAnalysisMetrics(data, filters.context, historyState, dashboardMetrics);
    } catch {
      calculationError = true;
    }
  }
  const aiAnalysis = useSprintAiAnalysis(data, filters.context, analysis);
  const closeAiAnalysis = useCallback(() => setAiDrawerOpen(false), []);
  const openAiAnalysis = () => {
    setAiDrawerOpen(true);
    if (aiAnalysis.available && aiAnalysis.status === 'idle') aiAnalysis.generate();
  };

  if (loading || thresholdState.loading) return <LoadingSkeleton variant="analysis" label="Chargement de l’analyse" />;
  if (error) return <section className={statePanel} role="alert"><span className={`${stateIcon} ${errorIcon}`} aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2 className={stateTitle}>Analyse indisponible</h2><p className={stateCopy}>{error}</p></div><button className={retryButton} type="button" onClick={reload}>Réessayer</button></section>;
  if (!data?.epics.length || !data?.sprints.length) return <section className={statePanel}><span className={stateIcon} aria-hidden="true"><AppIcon name="analysis" size={20} /></span><div><h2 className={stateTitle}>Aucune analyse disponible</h2><p className={stateCopy}>Un Epic et un sprint sont nécessaires pour calculer les indicateurs.</p></div></section>;
  if (calculationError || !analysis) return <section className={statePanel} role="alert"><span className={`${stateIcon} ${errorIcon}`} aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2 className={stateTitle}>Calcul de l’analyse indisponible</h2><p className={stateCopy}>Les données reçues ne permettent pas de calculer les risques.</p></div></section>;

  const sprintLabel = analysis.metrics.selectedSprints.map((sprint) => sprint.name || sprint.id).join(' · ');
  const contextLabel = `${sprintLabel || 'Sprint indisponible'} · ${filters.context.scope === 'All' ? 'Global' : filters.context.scope}`;
  return (
    <section className="react-analysis-page animate-page-enter grid gap-content pb-compact max-[700px]:gap-[11px]">
      <AnalysisFilters data={data} context={filters.context} availableSprints={filters.availableSprints} actions={filters} />
      <header className="react-analysis-banner flex items-center justify-between gap-section px-[18px] py-[17px] border border-border rounded-app-panel bg-surface shadow-app-panel max-[700px]:items-start max-[700px]:flex-col"><div><span className="text-[#4a8f0d] text-label font-extrabold tracking-[0.08em] uppercase">{analysis.metrics.selectedEpic?.key || 'Epic'} · {filters.context.scope === 'All' ? 'Global' : filters.context.scope}</span><h1 className="mt-[5px] mb-0 text-page-title tracking-[-0.025em]">Analyse décisionnelle</h1><p className="mt-[5px] mb-0 text-muted text-body">{sprintLabel} · risques, évolutions et priorités du périmètre actif.</p></div><strong className={sourceBadge}>{data.source === 'jira' ? 'Données Jira + GitHub' : 'Analyse de simulation'}</strong></header>
      <RiskSummary analysis={analysis} scope={filters.context.scope} />
      <SprintComparison variations={analysis.variations} comparisonLabel={analysis.comparisonLabel} loading={historyState.status === 'loading'} />
      <PlatformComparison key={`platform-${contextKey}`} platforms={analysis.platforms} activeScope={filters.context.scope} />
      <ImpactUrgencyMatrix matrix={analysis.matrix} selectionLabel={sprintLabel} onOpenItem={(item) => setActiveDetail(buildMatrixItemDetail(item, data))} />
      <AnalysisRecommendations metrics={analysis.metrics} recommendations={analysis.recommendations} detailedAvailable={analysis.matrix.available} evaluationAvailable={canEvaluateDashboardContext(analysis.metrics)} onOpenAlert={(alert) => setActiveDetail(buildAnalysisAlertDetail(alert, data, analysis.metrics, filters.context))} />
      <SprintAiAnalysis
        state={aiAnalysis}
        open={aiDrawerOpen}
        onOpen={openAiAnalysis}
        onClose={closeAiAnalysis}
      />
      {activeDetail && <AnalysisDetailsDialog detail={activeDetail} contextLabel={contextLabel} onClose={() => setActiveDetail(null)} />}
    </section>
  );
}

export default AnalysisPage;
