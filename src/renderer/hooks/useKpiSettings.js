import { useEffect, useMemo, useState } from 'react';
import useKpiThresholds from './useKpiThresholds';

function copy(value) {
  return value ? JSON.parse(JSON.stringify(value)) : null;
}

function setPath(source, path, value) {
  const [group, key] = path.split('.');
  return { ...source, [group]: { ...source[group], [key]: value } };
}

function useKpiSettings(data) {
  const thresholdState = useKpiThresholds(data);
  const service = globalThis.KpiThresholdService;
  const rules = globalThis.KpiThresholdRules;
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!thresholdState.thresholds) return;
    const current = copy(thresholdState.thresholds);
    setSaved(current);
    setDraft(current);
  }, [thresholdState.thresholds]);

  useEffect(() => {
    if (!status) return undefined;
    const timer = window.setTimeout(() => setStatus(null), 3200);
    return () => window.clearTimeout(timer);
  }, [status]);

  const validation = useMemo(() => (
    draft && rules?.validate ? rules.validate(draft) : { valid: false, errors: {} }
  ), [draft, rules]);
  const dirty = Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved));

  function update(path, value) {
    setDraft((current) => setPath(current, path, value));
    setStatus(null);
  }

  function cancel() {
    setDraft(copy(saved));
    setStatus({ tone: 'neutral', message: 'Modifications non enregistrées annulées.' });
  }

  async function save() {
    if (!validation.valid) {
      setStatus({ tone: 'error', message: 'Vérifiez les valeurs signalées avant l’enregistrement.' });
      return false;
    }
    setBusy(true);
    setStatus(null);
    try {
      const result = await service.update(draft);
      const current = copy(result);
      setSaved(current);
      setDraft(current);
      setStatus({ tone: 'success', message: 'Seuils enregistrés et indicateurs recalculés.' });
      return true;
    } catch {
      setStatus({ tone: 'error', message: data?.source === 'jira' ? 'Enregistrement impossible : SQL Server est indisponible.' : 'Enregistrement local impossible.' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setBusy(true);
    setStatus(null);
    try {
      const result = await service.reset();
      const current = copy(result);
      setSaved(current);
      setDraft(current);
      setStatus({ tone: 'success', message: 'Valeurs par défaut restaurées.' });
      return true;
    } catch {
      setStatus({ tone: 'error', message: data?.source === 'jira' ? 'Restauration impossible : SQL Server est indisponible.' : 'Restauration locale impossible.' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    loading: thresholdState.loading,
    draft,
    saved,
    dirty,
    busy,
    status,
    validation,
    bounds: rules?.BOUNDS || {},
    persistence: service?.getPersistenceInfo?.() || { mode: 'mock', status: 'error', projectKey: null },
    update,
    cancel,
    save,
    reset,
  };
}

export default useKpiSettings;
