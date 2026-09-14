import { useEffect, useState } from 'react';
import { getKpiHistory } from '../services/electronApi';
import { buildMockBurndown, normalizeRealBurndown } from '../services/dashboardBurndown';
import { createHistoryContextKey, createHistoryRequest } from '../services/dashboardKpiHistory';

const initialState = Object.freeze({ status: 'idle', data: null, history: null, histories: Object.freeze([]), contextKey: null, error: '' });

function useBurndownData(data, context, metrics, options = {}) {
  const [state, setState] = useState(initialState);
  const sprintKey = context.sprintIds.map(String).join(',');
  const paused = options.paused === true;
  const historyOverride = options.historyOverride || null;

  useEffect(() => {
    if (paused) return undefined;
    if (!data || !metrics) {
      setState(initialState);
      return undefined;
    }

    if (data.source !== 'jira') {
      const burndown = buildMockBurndown(metrics, context.scope);
      const request = createHistoryRequest(data, context);
      setState({
        status: burndown.available ? 'available' : 'unavailable',
        data: burndown,
        history: null,
        histories: Object.freeze([]),
        contextKey: createHistoryContextKey(request),
        error: '',
      });
      return undefined;
    }

    let active = true;
    const request = createHistoryRequest(data, context);
    const contextKey = createHistoryContextKey(request);
    if (historyOverride?.contextKey === contextKey) {
      const result = historyOverride.result;
      const burndown = normalizeRealBurndown(result?.burndown);
      setState({
        status: burndown.available ? 'available' : 'unavailable',
        data: burndown,
        history: result?.history || null,
        histories: Object.freeze([...(result?.histories || [])]),
        contextKey,
        error: '',
      });
      return undefined;
    }
    setState({ status: 'loading', data: null, history: null, histories: Object.freeze([]), contextKey, error: '' });
    getKpiHistory(request).then((result) => {
      if (!active) return;
      const burndown = normalizeRealBurndown(result?.burndown);
      setState({
        status: burndown.available ? 'available' : 'unavailable',
        data: burndown,
        history: result?.history || null,
        histories: Object.freeze([...(result?.histories || [])]),
        contextKey,
        error: '',
      });
    }).catch(() => {
      if (active) {
        setState({
          status: 'error',
          data: null,
          history: null,
          histories: Object.freeze([]),
          contextKey,
          error: 'L’historique SQL du Burndown est momentanément indisponible.',
        });
      }
    });

    return () => { active = false; };
  }, [data, context.epicId, context.scope, sprintKey, paused, historyOverride]);

  return state;
}

export default useBurndownData;
