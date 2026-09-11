function registerDataHandlers(ipcMain, dataProvider, authService) {
  ipcMain.handle('data:get-source-info', () => {
    authService.requireAuthenticated();
    return dataProvider.getSourceInfo();
  });
  ipcMain.handle('data:get-dashboard', () => {
    authService.requireAuthenticated();
    return dataProvider.getDashboardData();
  });
}

module.exports = Object.freeze({ registerDataHandlers });
