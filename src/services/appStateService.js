(function createAppStateService() {
  const STORAGE_KEY = 'comdev-kpi-context';
  const allowedPlatforms = new Set(['All', 'Web', 'Mobile']);
  let currentSprintId;
  let epics;
  let defaultEpic;
  let defaultContext;
  let context;

  function readSourceContext() {
    currentSprintId = String(window.FakeDataService?.getCurrentSprint?.().id || 'SPR-24');
    epics = window.FakeDataService?.getEpics?.() || [];
    defaultEpic = epics.find((epic) => epic.sprintIds?.includes(currentSprintId))
      || epics[0]
      || { id: 'EPIC-CX', sprintIds: [currentSprintId] };
    defaultContext = Object.freeze({
      epicId: defaultEpic.id,
      sprintId: currentSprintId,
      sprintIds: Object.freeze([currentSprintId]),
      platform: 'All',
    });
  }

  function sanitize(value = {}) {
    const epic = epics.find((item) => item.id === value.epicId)
      || epics.find((item) => item.sprintIds?.includes(value.sprintId))
      || defaultEpic;
    const epicSprintIds = epic.sprintIds?.length ? epic.sprintIds : [currentSprintId];
    const requestedSprintIds = Array.isArray(value.sprintIds)
      ? value.sprintIds
      : value.sprintId && epicSprintIds.includes(value.sprintId)
        ? [value.sprintId]
        : epicSprintIds;
    const sprintIds = epicSprintIds.filter((sprintId) => requestedSprintIds.includes(sprintId));
    const validSprintIds = sprintIds.length ? sprintIds : [epicSprintIds[0] || currentSprintId];
    return {
      epicId: epic.id,
      sprintId: validSprintIds[0],
      sprintIds: validSprintIds,
      platform: allowedPlatforms.has(value.platform) ? value.platform : defaultContext.platform,
    };
  }

  function load() {
    try {
      const storedContext = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return sanitize({
        ...storedContext,
        epicId: defaultEpic.id,
        sprintId: currentSprintId,
        sprintIds: [currentSprintId],
      });
    } catch (error) {
      console.warn('Le contexte enregistré est invalide.', error);
      return { ...defaultContext };
    }
  }

  readSourceContext();
  context = load();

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
    context = { ...defaultContext, sprintIds: [...defaultContext.sprintIds] };
    persist();
    notify();
    return getContext();
  }

  function reload(options = {}) {
    const previousContext = context;
    readSourceContext();
    context = options.preserve ? sanitize(previousContext) : load();
    persist();
    if (options.notify) notify();
    return getContext();
  }

  window.AppStateService = Object.freeze({ getContext, setContext, reset, reload });
}());
