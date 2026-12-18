import DashboardEmpty from '../components/dashboard/DashboardEmpty';
import DashboardError from '../components/dashboard/DashboardError';
import DashboardFilters from '../components/dashboard/DashboardFilters';
import DashboardLoading from '../components/dashboard/DashboardLoading';
import DashboardRefreshStatus from '../components/dashboard/DashboardRefreshStatus';
import SprintReportStatus from '../components/dashboard/SprintReportStatus';
import DashboardContextBanner from '../components/dashboard/DashboardContextBanner';
import DashboardAlerts from '../components/dashboard/alerts/DashboardAlerts';
import KpiGrid from '../components/dashboard/KpiGrid';
import DashboardCharts from '../components/dashboard/charts/DashboardCharts';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useDashboardFilters from '../hooks/useDashboardFilters';
import useDashboardRefresh from '../hooks/useDashboardRefresh';
import useBurndownData from '../hooks/useBurndownData';
import useKpiThresholds from '../hooks/useKpiThresholds';
import useSprintReportExport from '../hooks/useSprintReportExport';
import { buildDashboardKpis } from '../services/dashboardKpis';
import { buildDashboardKpiVariations } from '../services/dashboardKpiHistory';
import { buildDashboardCharts } from '../services/dashboardCharts';
import { buildDashboardAlerts, canEvaluateDashboardContext } from '../services/dashboardAlerts';
import { calculateDashboardMetrics } from '../services/dashboardMetrics';

function DashboardPage() {
  const { data, error, loading, reload, replaceData } = useSharedDashboardData();
  const filters = useDashboardFilters(data);
  const thresholdState = useKpiThresholds(data);
  const refreshState = useDashboardRefresh(data, filters.context, replaceData);

  let cards;
  let charts;
  let alerts = [];
  let metrics = null;
  let metricsError = false;
  if (data?.epics.length && data?.sprints.length) {
    try {
      metrics = calculateDashboardMetrics(data, filters.context);
      charts = buildDashboardCharts(metrics, filters.context.scope);
      alerts = buildDashboardAlerts(data, metrics, filters.context);
    } catch {
      metricsError = true;
    }
  }
  const historyState = useBurndownData(data, filters.context, metrics, {
    paused: refreshState.refreshing,
    historyOverride: refreshState.historyOverride,
  });
  if (metrics) {
    const variations = buildDashboardKpiVariations(data, filters.context, metrics, historyState);
    cards = buildDashboardKpis(metrics, variations);
  }
  const reportState = useSprintReportExport({
    data,
    context: filters.context,
    metrics,
    cards,
    alerts,
    ready: !thresholdState.loading && !refreshState.refreshing,
  });

  const visualContextKey = `${filters.context.epicId || ''}|${filters.context.sprintIds.join(',')}|${filters.context.scope}|${refreshState.synchronizedAt || ''}`;

  if (loading) return <DashboardLoading />;
  if (error) return <DashboardError message={error} onRetry={reload} />;
  if (!data || !data.epics.length || !data.sprints.length) return <DashboardEmpty onRetry={reload} />;
  if (metricsError) {
    return <DashboardError message="Les données reçues ne peuvent pas être résumées avec les filtres actifs." onRetry={reload} />;
  }
  return (
    <section className="react-dashboard-page animate-page-enter grid gap-section">
      <DashboardFilters
        epics={data.epics}
        sprints={filters.availableSprints}
        context={filters.context}
        onEpicChange={filters.selectEpic}
        onSprintToggle={filters.toggleSprint}
        onScopeChange={filters.selectScope}
        onReset={filters.reset}
        onRefresh={refreshState.refresh}
        refreshing={refreshState.refreshing}
        onExport={reportState.exportReport}
        exporting={reportState.exporting}
        exportDisabled={!reportState.available}
        exportTitle={reportState.unavailableReason}
      />
      <DashboardRefreshStatus
        status={refreshState.status}
        message={refreshState.message}
      />
      <SprintReportStatus status={reportState.status} message={reportState.message} />
      <DashboardContextBanner
        data={data}
        context={filters.context}
        metrics={metrics}
        synchronizedAt={refreshState.synchronizedAt}
      />
      {thresholdState.loading
        ? <DashboardLoading compact />
        : <KpiGrid cards={cards} refreshing={refreshState.refreshing} animationKey={visualContextKey} />}
      <DashboardCharts charts={charts} burndown={historyState} animationKey={visualContextKey} />
      {!thresholdState.loading && <DashboardAlerts metrics={metrics} alerts={alerts} evaluationAvailable={canEvaluateDashboardContext(metrics)} />}
    </section>
  );
}

export default DashboardPage;
