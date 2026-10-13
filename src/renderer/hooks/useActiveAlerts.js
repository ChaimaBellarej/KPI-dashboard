import { useEffect, useMemo, useState } from 'react';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useKpiThresholds from './useKpiThresholds';
import { DASHBOARD_CONTEXT_EVENT, readStoredContext } from './useDashboardFilters';
import { buildAlertCenter } from '../services/alertCenterService';

function useActiveAlerts() {
  const { data, error, loading } = useSharedDashboardData();
  const thresholdState = useKpiThresholds(data);
  const [context, setContext] = useState(null);

  useEffect(() => {
    if (data) setContext(readStoredContext(data));
  }, [data]);

  useEffect(() => {
    const updateContext = (event) => {
      if (event.detail) setContext(event.detail);
    };
    window.addEventListener(DASHBOARD_CONTEXT_EVENT, updateContext);
    return () => window.removeEventListener(DASHBOARD_CONTEXT_EVENT, updateContext);
  }, []);

  const result = useMemo(() => {
    if (!data || !context || thresholdState.loading) return { alerts: [], context: null, calculationError: false };
    try {
      return { ...buildAlertCenter(data, context), calculationError: false };
    } catch {
      return { alerts: [], context: null, calculationError: true };
    }
  }, [data, context, thresholdState.thresholds, thresholdState.loading]);

  return Object.freeze({
    alerts: result.alerts,
    context: result.context,
    loading: loading || thresholdState.loading,
    error: error || (result.calculationError ? 'Les alertes ne peuvent pas être calculées.' : ''),
  });
}

export default useActiveAlerts;
