function registerKpiSettingsHandlers(ipcMain, kpiSettingsService, authService) {
  ipcMain.handle('settings:kpi:get', (_event, projectKey) => {
    authService.requireAuthenticated();
    return kpiSettingsService.getKpiSettings(projectKey);
  });
  ipcMain.handle('settings:kpi:save', (_event, projectKey, settings) => {
    authService.requireAuthenticated();
    return kpiSettingsService.saveKpiSettings(projectKey, settings);
  });
}

module.exports = Object.freeze({ registerKpiSettingsHandlers });
