import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createHistoryContextKey, createHistoryRequest } from '../services/dashboardKpiHistory';
import { refreshDashboardForContext } from '../services/dashboardRefresh';

const initialState = Object.freeze({
  status: 'idle',
  message: '',
  synchronizedAt: null,
  historyOverride: null,
});

function useDashboardRefresh(data, context, replaceData) {
  const [state, setState] = useState(initialState);
  const inFlight = useRef(false);
  const sprintKey = context.sprintIds.map(String).join(',');
  const activeContextKey = useMemo(() => (
    data ? createHistoryContextKey(createHistoryRequest(data, context)) : null
  ), [data, context.epicId, context.scope, sprintKey]);

  useEffect(() => {
    setState((current) => {
      if (!current.historyOverride || current.historyOverride.contextKey === activeContextKey) return current;
      return { ...current, historyOverride: null };
    });
  }, [activeContextKey]);

  const refresh = useCallback(async () => {
    if (inFlight.current || !data) return null;
    inFlight.current = true;
    setState((current) => ({ ...current, status: 'refreshing', message: '' }));

    try {
      const result = await refreshDashboardForContext(context);
      replaceData(result.data);
      const historyOverride = result.captureResult?.mode === 'real' && result.historyContextKey
        ? Object.freeze({ contextKey: result.historyContextKey, result: result.captureResult })
        : null;
      const message = result.snapshotUnavailable
        ? 'Données actualisées, mais le snapshot SQL n’a pas pu être enregistré.'
        : result.captureResult?.mode === 'real'
          ? result.captureResult.deduplicatedCount === result.captureResult.saved.length
            ? 'Données actualisées. Le snapshot existant est déjà à jour.'
            : 'Données actualisées et snapshot enregistré.'
          : 'Données actualisées.';
      setState({
        status: result.snapshotUnavailable ? 'warning' : 'success',
        message,
        synchronizedAt: result.synchronizedAt,
        historyOverride,
      });
      return result;
    } catch {
      setState((current) => ({
        ...current,
        status: 'error',
        message: 'Actualisation impossible. Vérifiez les services Jira et GitHub puis réessayez.',
      }));
      return null;
    } finally {
      inFlight.current = false;
    }
  }, [data, context.epicId, context.scope, sprintKey, replaceData]);

  return Object.freeze({ ...state, refreshing: state.status === 'refreshing', refresh });
}

export default useDashboardRefresh;
