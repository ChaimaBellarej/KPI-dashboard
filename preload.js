const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', Object.freeze({
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),
  refreshDashboard: () => ipcRenderer.invoke('dashboard:refresh'),
  getDataSourceInfo: () => ipcRenderer.invoke('data:get-source-info'),
  getDashboardData: () => ipcRenderer.invoke('data:get-dashboard'),
}));
