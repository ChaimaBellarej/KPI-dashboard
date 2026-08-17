const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', Object.freeze({
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),
  refreshDashboard: () => ipcRenderer.invoke('dashboard:refresh'),
}));

