(function createAppStateService() {
  const STORAGE_KEY = 'comdev-kpi-context';
  const currentSprintId = window.FakeDataService?.getCurrentSprint?.().id || 'SPR-24';
  const DEFAULT_CONTEXT = Object.freeze({ sprintId: currentSprintId, platform: 'All' });
  const allowedPlatforms = new Set(['All', 'Web', 'Mobile']);

  function sanitize(value = {}) {
    return {
      sprintId: typeof value.sprintId === 'string' && value.sprintId.trim() ? value.sprintId : DEFAULT_CONTEXT.sprintId,
      platform: allowedPlatforms.has(value.platform) ? value.platform : DEFAULT_CONTEXT.platform,
    };
  }

  function load() {
    try {
      return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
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
    return Object.freeze({ ...context });
  }

  function setContext(partialContext) {
    const nextContext = sanitize({ ...context, ...partialContext });
    if (nextContext.sprintId === context.sprintId && nextContext.platform === context.platform) return getContext();
    context = nextContext;
    persist();
    notify();
    return getContext();
  }

  function reset() {
    context = { ...DEFAULT_CONTEXT };
    persist();
    notify();
    return getContext();
  }

  window.AppStateService = Object.freeze({ getContext, setContext, reset });
}());
