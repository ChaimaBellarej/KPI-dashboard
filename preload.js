const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', Object.freeze({
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),
  refreshDashboard: () => ipcRenderer.invoke('dashboard:refresh'),
  getDataSourceInfo: () => ipcRenderer.invoke('data:get-source-info'),
  getDashboardData: () => ipcRenderer.invoke('data:get-dashboard'),
  getKpiSettings: (projectKey) => ipcRenderer.invoke('settings:kpi:get', projectKey),
  saveKpiSettings: (projectKey, settings) => ipcRenderer.invoke('settings:kpi:save', projectKey, settings),
  captureKpiSnapshots: (context) => ipcRenderer.invoke('snapshots:capture', context),
  getKpiHistory: (context) => ipcRenderer.invoke('snapshots:get-history', context),
  exportSprintReport: (report) => ipcRenderer.invoke('reports:export-sprint-pdf', report),
  analyzeSprint: (payload) => ipcRenderer.invoke('ai:analyze-sprint', payload),
  login: (credentials) => ipcRenderer.invoke('auth:login', {
    username: credentials?.username,
    password: credentials?.password,
    rememberMe: credentials?.rememberMe === true,
  }),
  logout: () => ipcRenderer.invoke('auth:logout'),
  getCurrentUser: () => ipcRenderer.invoke('auth:get-current-user'),
}));
