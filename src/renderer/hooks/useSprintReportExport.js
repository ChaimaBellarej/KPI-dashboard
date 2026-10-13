import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildSprintReportModel, requestSprintReportExport } from '../services/sprintReportService';

const initialState = Object.freeze({ status: 'idle', message: '' });

function useSprintReportExport({ data, context, metrics, cards, alerts, ready = true }) {
  const [state, setState] = useState(initialState);
  const inFlight = useRef(false);
  const sprintKey = context.sprintIds.map(String).join(',');
  const available = Boolean(ready && data && metrics && cards?.length && context.sprintIds.length === 1);
  const unavailableReason = context.sprintIds.length !== 1
    ? 'Sélectionnez un seul sprint pour exporter son rapport.'
    : !ready || !metrics || !cards?.length
      ? 'Le rapport sera disponible lorsque les KPI seront chargés.'
      : '';

  useEffect(() => {
    setState(initialState);
  }, [context.epicId, context.scope, sprintKey]);

  const exportReport = useCallback(async () => {
    if (inFlight.current || !available) return null;
    inFlight.current = true;
    setState({ status: 'loading', message: 'Génération du rapport PDF…' });
    try {
      const model = buildSprintReportModel({ data, context, metrics, cards, alerts });
      const result = await requestSprintReportExport(model);
      if (result?.cancelled) {
        setState({ status: 'neutral', message: 'Export annulé.' });
        return result;
      }
      if (!result?.success) throw new Error(result?.error || 'REPORT_EXPORT_FAILED');
      setState({ status: 'success', message: `Rapport enregistré : ${result.fileName || 'fichier PDF'}` });
      return result;
    } catch {
      setState({ status: 'error', message: 'Le rapport PDF n’a pas pu être généré. Réessayez.' });
      return null;
    } finally {
      inFlight.current = false;
    }
  }, [available, data, context.epicId, context.scope, sprintKey, metrics, cards, alerts]);

  return useMemo(() => Object.freeze({
    ...state,
    available,
    unavailableReason,
    exporting: state.status === 'loading',
    exportReport,
  }), [state, available, unavailableReason, exportReport]);
}

export default useSprintReportExport;
