import { useEffect, useState } from 'react';
import '../../shared/kpiThresholdRules.js';
import '../../services/kpiThresholdService.js';

function useKpiThresholds(data) {
  const service = globalThis.KpiThresholdService;
  const [state, setState] = useState(() => ({
    thresholds: service?.getThresholds?.() || null,
    loading: Boolean(data),
  }));

  useEffect(() => {
    if (!data || !service?.initialize) return undefined;
    let active = true;
    const mode = data.source === 'jira' ? 'real' : 'mock';
    const projectKey = data.project?.key || data.project?.id || null;

    setState((current) => ({ ...current, loading: true }));
    service.initialize({ mode, projectKey }).then((thresholds) => {
      if (active) setState({ thresholds, loading: false });
    }).catch(() => {
      if (active) setState({ thresholds: service.getThresholds(), loading: false });
    });

    return () => { active = false; };
  }, [data, service]);

  useEffect(() => {
    if (!service?.getThresholds) return undefined;
    const updateThresholds = (event) => {
      setState({ thresholds: event.detail || service.getThresholds(), loading: false });
    };
    window.addEventListener('kpi-thresholds-change', updateThresholds);
    return () => window.removeEventListener('kpi-thresholds-change', updateThresholds);
  }, [service]);

  return state;
}

export default useKpiThresholds;
