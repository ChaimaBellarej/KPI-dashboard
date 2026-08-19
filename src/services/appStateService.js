(function createAppStateService() {
  const STORAGE_KEY = 'comdev-kpi-context';
  const currentSprintId = window.FakeDataService?.getCurrentSprint?.().id || 'SPR-24';
  const epics = window.FakeDataService?.getEpics?.() || [];
  const defaultEpic = epics.find((epic) => epic.sprintIds.includes(currentSprintId)) || epics[0] || { id: 'EPIC-CX', sprintIds: [currentSprintId] };
  const DEFAULT_CONTEXT = Object.freeze({ epicId: defaultEpic.id, sprintId: currentSprintId, sprintIds: Object.freeze([...defaultEpic.sprintIds]), platform: 'All' });
  const allowedPlatforms = new Set(['All', 'Web', 'Mobile']);

  function sanitize(value = {}) {
    const epic = epics.find((item) => item.id === value.epicId)
      || epics.find((item) => item.sprintIds.includes(value.sprintId))
      || defaultEpic;
    const requestedSprintIds = Array.isArray(value.sprintIds)
      ? value.sprintIds
      : value.sprintId && epic.sprintIds.includes(value.sprintId)
        ? [value.sprintId]
        : epic.sprintIds;
    const sprintIds = epic.sprintIds.filter((sprintId) => requestedSprintIds.includes(sprintId));
    const validSprintIds = sprintIds.length ? sprintIds : [epic.sprintIds[0] || currentSprintId];
    return {
      epicId: epic.id,
      sprintId: validSprintIds[0],
      sprintIds: validSprintIds,
      platform: allowedPlatforms.has(value.platform) ? value.platform : DEFAULT_CONTEXT.platform,
    };
  }

  function load() {
    try {
      const storedContext = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (!storedContext.epicId || !Array.isArray(storedContext.sprintIds)) {
        const migratedEpic = epics.find((epic) => epic.sprintIds.includes(storedContext.sprintId)) || defaultEpic;
        return sanitize({ ...storedContext, epicId: migratedEpic.id, sprintIds: migratedEpic.sprintIds });
      }
      return sanitize(storedContext);
    } catch (error) {
      console.warn('Le contexte enregistré est invalide.', error);
      return { ...DEFAULT_CONTEXT };
    }
  }

  let context = load();

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(context));
    } catch (error) {
      console.warn('Impossible de mémoriser le contexte global.', error);
    }
  }

  function notify() {
    window.dispatchEvent(new CustomEvent('app-context-change', { detail: getContext() }));
  }

  function getContext() {
    return Object.freeze({ ...context, sprintIds: Object.freeze([...context.sprintIds]) });
  }

  function setContext(partialContext) {
    const nextValue = { ...context, ...partialContext };
    if (Object.prototype.hasOwnProperty.call(partialContext, 'sprintId') && !Object.prototype.hasOwnProperty.call(partialContext, 'sprintIds')) {
      nextValue.sprintIds = [partialContext.sprintId];
    }
    const nextContext = sanitize(nextValue);
    const sameSprints = nextContext.sprintIds.length === context.sprintIds.length
      && nextContext.sprintIds.every((sprintId, index) => sprintId === context.sprintIds[index]);
    if (nextContext.epicId === context.epicId && sameSprints && nextContext.platform === context.platform) return getContext();
    context = nextContext;
    persist();
    notify();
    return getContext();
  }

  function reset() {
    context = { ...DEFAULT_CONTEXT, sprintIds: [...DEFAULT_CONTEXT.sprintIds] };
    persist();
    notify();
    return getContext();
  }

  window.AppStateService = Object.freeze({ getContext, setContext, reset });
}());
