import { captureKpiSnapshots, getDashboardData, refreshDashboard } from './electronApi';
import { createHistoryContextKey, createHistoryRequest } from './dashboardKpiHistory';

async function refreshDashboardForContext(context) {
  const [refreshResult, data] = await Promise.all([
    refreshDashboard(),
    getDashboardData(),
  ]);
  if (!data || typeof data !== 'object') throw new Error('DASHBOARD_DATA_UNAVAILABLE');

  let captureResult = null;
  let snapshotUnavailable = false;
  let historyContextKey = null;
  if (data?.source === 'jira') {
    const request = createHistoryRequest(data, context);
    historyContextKey = createHistoryContextKey(request);
    try {
      captureResult = await captureKpiSnapshots(request);
    } catch {
      snapshotUnavailable = true;
    }
  }

  return Object.freeze({
    data,
    synchronizedAt: refreshResult?.synchronizedAt || new Date().toISOString(),
    captureResult,
    historyContextKey,
    snapshotUnavailable,
  });
}

export { refreshDashboardForContext };
