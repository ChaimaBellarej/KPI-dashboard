(function createKpiHistoryService(globalScope) {
  let requestSequence = 0;
  let activeState = Object.freeze({
    mode: 'mock',
    status: 'unavailable',
    contextKey: null,
    history: null,
    histories: Object.freeze([]),
    burndown: null,
  });

  function getRequest(data) {
    const context = globalScope.AppStateService.getContext();
    return Object.freeze({
      projectKey: data.project?.key || data.project?.id || null,
      epicKey: context.epicId || null,
      sprintIds: Object.freeze([...context.sprintIds].map(String)),
      scope: context.platform === 'All' ? 'Global' : context.platform,
    });
  }

  function createContextKey(request) {
    return [
      request.projectKey || '',
      request.epicKey || '',
      request.sprintIds.join(','),
      request.scope,
    ].join('|');
  }

  function notify() {
    globalScope.dispatchEvent(new CustomEvent('kpi-history-change'));
  }

  function setUnavailable(mode, contextKey, status, shouldNotify) {
    activeState = Object.freeze({
      mode,
      status,
      contextKey,
      history: null,
      histories: Object.freeze([]),
      burndown: null,
    });
    if (shouldNotify) notify();
    return activeState;
  }

  function applyResult(result, contextKey, shouldNotify = true) {
    activeState = Object.freeze({
      mode: result?.mode === 'real' ? 'real' : 'mock',
      status: result?.history?.current ? 'available' : 'unavailable',
      contextKey,
      history: result?.history || null,
      histories: Object.freeze([...(result?.histories || [])]),
      burndown: result?.burndown || null,
    });
    if (shouldNotify) notify();
    return activeState;
  }

  async function load(data, options = {}) {
    const shouldNotify = options.notify !== false;
    const request = getRequest(data);
    const contextKey = createContextKey(request);
    const sequence = ++requestSequence;

    if (data.source !== 'jira') return setUnavailable('mock', contextKey, 'unavailable', shouldNotify);
    if (!globalScope.electronAPI?.getKpiHistory) return setUnavailable('real', contextKey, 'error', shouldNotify);

    try {
      const result = await globalScope.electronAPI.getKpiHistory(request);
      if (sequence !== requestSequence) return activeState;
      return applyResult(result, contextKey, shouldNotify);
    } catch (error) {
      if (sequence !== requestSequence) return activeState;
      console.error('Historique KPI SQL indisponible.', error);
      return setUnavailable('real', contextKey, 'error', shouldNotify);
    }
  }

  function applyCapture(result, data, options = {}) {
    if (!result || result.mode !== 'real') return activeState;
    requestSequence += 1;
    const request = getRequest(data);
    return applyResult(result, createContextKey(request), options.notify !== false);
  }

  function getHistory() {
    if (activeState.mode !== 'real') return null;
    const data = globalScope.FakeDataService?.getDashboardData();
    if (!data) return null;
    const currentContextKey = createContextKey(getRequest(data));
    return currentContextKey === activeState.contextKey ? activeState.history : null;
  }

  function getState() {
    return activeState;
  }

  function getBurndown() {
    if (activeState.mode !== 'real') return null;
    const data = globalScope.FakeDataService?.getDashboardData();
    if (!data) return null;
    const currentContextKey = createContextKey(getRequest(data));
    return currentContextKey === activeState.contextKey ? activeState.burndown : null;
  }

  globalScope.KpiHistoryService = Object.freeze({ load, applyCapture, getHistory, getBurndown, getState });
}(window));
