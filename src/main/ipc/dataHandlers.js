function registerDataHandlers(ipcMain, dataProvider) {
  ipcMain.handle('data:get-source-info', () => dataProvider.getSourceInfo());
  ipcMain.handle('data:get-dashboard', () => dataProvider.getDashboardData());
}

module.exports = Object.freeze({ registerDataHandlers });
