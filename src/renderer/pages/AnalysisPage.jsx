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
  if (error) return <section className="react-analysis-state" role="alert"><span className="react-state-icon react-state-icon--error" aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2>Analyse indisponible</h2><p>{error}</p></div><button type="button" onClick={reload}>Réessayer</button></section>;
  if (!data?.epics.length || !data?.sprints.length) return <section className="react-analysis-state"><span className="react-state-icon" aria-hidden="true"><AppIcon name="analysis" size={20} /></span><div><h2>Aucune analyse disponible</h2><p>Un Epic et un sprint sont nécessaires pour calculer les indicateurs.</p></div></section>;
  if (calculationError || !analysis) return <section className="react-analysis-state" role="alert"><span className="react-state-icon react-state-icon--error" aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2>Calcul de l’analyse indisponible</h2><p>Les données reçues ne permettent pas de calculer les risques.</p></div></section>;

  const sprintLabel = analysis.metrics.selectedSprints.map((sprint) => sprint.name || sprint.id).join(' · ');
  const contextLabel = `${sprintLabel || 'Sprint indisponible'} · ${filters.context.scope === 'All' ? 'Global' : filters.context.scope}`;
  return (
    <section className="react-analysis-page animate-page-enter">
      <AnalysisFilters data={data} context={filters.context} availableSprints={filters.availableSprints} actions={filters} />
      <header className="react-analysis-banner"><div><span>{analysis.metrics.selectedEpic?.key || 'Epic'} · {filters.context.scope === 'All' ? 'Global' : filters.context.scope}</span><h1>Analyse décisionnelle</h1><p>{sprintLabel} · risques, évolutions et priorités du périmètre actif.</p></div><strong>{data.source === 'jira' ? 'Données Jira + GitHub' : 'Analyse de simulation'}</strong></header>
      <RiskSummary analysis={analysis} scope={filters.context.scope} />
      <SprintComparison variations={analysis.variations} comparisonLabel={analysis.comparisonLabel} loading={historyState.status === 'loading'} />
      <PlatformComparison key={`platform-${contextKey}`} platforms={analysis.platforms} activeScope={filters.context.scope} />
      <ImpactUrgencyMatrix matrix={analysis.matrix} selectionLabel={sprintLabel} onOpenItem={(item) => setActiveDetail(buildMatrixItemDetail(item, data))} />
      <AnalysisRecommendations recommendations={analysis.recommendations} detailedAvailable={analysis.matrix.available} onOpenAlert={(alert) => setActiveDetail(buildAnalysisAlertDetail(alert, data, analysis.metrics, filters.context))} />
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
