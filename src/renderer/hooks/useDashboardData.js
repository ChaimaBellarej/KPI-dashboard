import { useCallback, useEffect, useState } from 'react';
import { getDashboardData } from '../services/electronApi';

function normalizeCollections(value) {
  if (!value || typeof value !== 'object') return null;
  return {
    ...value,
    epics: Array.isArray(value.epics) ? value.epics : [],
    sprints: Array.isArray(value.sprints) ? value.sprints : [],
    tickets: Array.isArray(value.tickets) ? value.tickets : [],
    bugs: Array.isArray(value.bugs) ? value.bugs : [],
  };
}

function useDashboardData() {
  const [state, setState] = useState({ data: null, error: '', loading: true });

  const replaceData = useCallback((value) => {
    const data = normalizeCollections(value);
    setState({ data, error: '', loading: false });
    return data;
  }, []);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, error: '', loading: true }));
    try {
      const data = normalizeCollections(await getDashboardData());
      setState({ data, error: '', loading: false });
    } catch {
      setState({
        data: null,
        error: 'Les données du Dashboard sont indisponibles. Vérifiez la source puis réessayez.',
        loading: false,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    getDashboardData().then((value) => {
      if (active) setState({ data: normalizeCollections(value), error: '', loading: false });
    }).catch(() => {
      if (active) {
        setState({
          data: null,
          error: 'Les données du Dashboard sont indisponibles. Vérifiez la source puis réessayez.',
          loading: false,
        });
      }
    });
    return () => { active = false; };
  }, []);

  return { ...state, reload: load, replaceData };
}

export default useDashboardData;
