function getElectronApi() {
  return window.electronAPI || null;
}

function requireMethod(methodName) {
  const method = getElectronApi()?.[methodName];
  if (typeof method !== 'function') throw new Error(`API Electron indisponible : ${methodName}`);
  return method;
}

async function getAppInfo() {
  const electronApi = getElectronApi();
  if (!electronApi?.getAppInfo) {
    return { bridgeAvailable: false, version: null };
  }

  try {
    const appInfo = await electronApi.getAppInfo();
    return {
      bridgeAvailable: true,
      version: appInfo?.version || null,
    };
  } catch {
    return { bridgeAvailable: true, version: null };
  }
}

async function getCurrentUser() {
  return requireMethod('getCurrentUser')();
}

async function login(credentials) {
  return requireMethod('login')({
    username: credentials?.username,
    password: credentials?.password,
    rememberMe: credentials?.rememberMe === true,
  });
}

async function logout() {
  return requireMethod('logout')();
}

async function getDashboardData() {
  return requireMethod('getDashboardData')();
}

async function refreshDashboard() {
  return requireMethod('refreshDashboard')();
}

async function captureKpiSnapshots(context) {
  return requireMethod('captureKpiSnapshots')(context);
}

async function getKpiHistory(context) {
  return requireMethod('getKpiHistory')(context);
}

async function exportSprintReport(report) {
  return requireMethod('exportSprintReport')(report);
}

async function analyzeSprint(payload) {
  return requireMethod('analyzeSprint')(payload);
}

export {
  analyzeSprint,
  captureKpiSnapshots,
  exportSprintReport,
  getAppInfo,
  getCurrentUser,
  getDashboardData,
  getKpiHistory,
  login,
  logout,
  refreshDashboard,
};
