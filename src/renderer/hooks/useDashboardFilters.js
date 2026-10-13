import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'comdev-kpi-context';
const SESSION_INITIALIZED_KEY = 'comdev-kpi-context-initialized';
const DASHBOARD_CONTEXT_EVENT = 'dashboard-context-change';
const scopes = new Set(['All', 'Web', 'Mobile']);

function sprintIdsForEpic(data, epic) {
  const allSprintIds = data.sprints.map((sprint) => String(sprint.id));
  const linkedIds = Array.isArray(epic?.sprintIds) ? epic.sprintIds.map(String) : [];
  return linkedIds.length ? linkedIds.filter((id) => allSprintIds.includes(id)) : allSprintIds;
}

function defaultContext(data) {
  const currentSprintId = String(data.currentSprint?.id || data.sprints[0]?.id || '');
  const epic = data.epics.find((item) => (item.sprintIds || []).map(String).includes(currentSprintId)) || data.epics[0];
  return { epicId: epic?.id || '', sprintIds: currentSprintId ? [currentSprintId] : [], scope: 'All' };
}

function sanitizeContext(data, value = {}) {
  const fallback = defaultContext(data);
  const epic = data.epics.find((item) => String(item.id) === String(value.epicId))
    || data.epics.find((item) => (item.sprintIds || []).map(String).includes(String(value.sprintIds?.[0])))
    || data.epics.find((item) => String(item.id) === String(fallback.epicId));
  const validSprintIds = sprintIdsForEpic(data, epic);
  const requested = Array.isArray(value.sprintIds) ? value.sprintIds.map(String) : [];
  const selected = validSprintIds.filter((id) => requested.includes(id));
  return {
    epicId: epic?.id || fallback.epicId,
    sprintIds: selected.length ? selected : fallback.sprintIds.filter((id) => validSprintIds.includes(id)).length
      ? fallback.sprintIds.filter((id) => validSprintIds.includes(id))
      : validSprintIds.slice(0, 1),
    scope: scopes.has(value.scope || value.platform) ? (value.scope || value.platform) : 'All',
  };
}

function readStoredContext(data) {
  try {
    return sanitizeContext(data, JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  } catch {
    return defaultContext(data);
  }
}

function readInitialContext(data) {
  const initial = defaultContext(data);
  try {
    if (sessionStorage.getItem(SESSION_INITIALIZED_KEY) === 'true') {
      return readStoredContext(data);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      epicId: initial.epicId,
      sprintId: initial.sprintIds[0] || null,
      sprintIds: initial.sprintIds,
      platform: initial.scope,
    }));
    sessionStorage.setItem(SESSION_INITIALIZED_KEY, 'true');
  } catch {
    return initial;
  }
  return initial;
}

function useDashboardFilters(data) {
  const [context, setContext] = useState(null);

  useEffect(() => {
    if (data) setContext(readInitialContext(data));
  }, [data]);

  useEffect(() => {
    if (!context) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        epicId: context.epicId,
        sprintId: context.sprintIds[0] || null,
        sprintIds: context.sprintIds,
        platform: context.scope,
      }));
    } catch {
      // Context synchronization remains available when storage is unavailable.
    }
    window.dispatchEvent(new CustomEvent(DASHBOARD_CONTEXT_EVENT, { detail: { ...context, sprintIds: [...context.sprintIds] } }));
  }, [context]);

  const safeData = data || { currentSprint: null, epics: [], sprints: [] };
  const effectiveContext = context || defaultContext(safeData);
  const activeEpic = data?.epics.find((epic) => String(epic.id) === String(effectiveContext.epicId)) || null;
  const availableSprints = useMemo(() => {
    if (!data || !activeEpic) return [];
    const availableIds = new Set(sprintIdsForEpic(data, activeEpic));
    return data.sprints.filter((sprint) => availableIds.has(String(sprint.id)));
  }, [data, activeEpic]);

  function selectEpic(epicId) {
    const epic = data.epics.find((item) => String(item.id) === String(epicId));
    const sprintIds = sprintIdsForEpic(data, epic);
    setContext({ epicId: epic.id, sprintIds, scope: context?.scope || 'All' });
  }

  function toggleSprint(sprintId) {
    const id = String(sprintId);
    setContext((current) => {
      const selected = current.sprintIds.includes(id)
        ? current.sprintIds.filter((item) => item !== id)
        : [...current.sprintIds, id];
      return selected.length ? { ...current, sprintIds: selected } : current;
    });
  }

  function selectScope(scope) {
    if (scopes.has(scope)) setContext((current) => ({ ...current, scope }));
  }

  function reset() {
    setContext(defaultContext(data));
  }

  return {
    context: effectiveContext,
    availableSprints,
    selectEpic,
    toggleSprint,
    selectScope,
    reset,
  };
}

export default useDashboardFilters;
export { DASHBOARD_CONTEXT_EVENT, readStoredContext };
