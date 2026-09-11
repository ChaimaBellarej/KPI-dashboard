function registerSnapshotHandlers(ipcMain, snapshotService, authService) {
  ipcMain.handle('snapshots:capture', (_event, context) => {
    authService.requireAuthenticated();
    return snapshotService.captureSnapshots(context);
  });
  ipcMain.handle('snapshots:get-history', (_event, context) => {
    authService.requireAuthenticated();
    return snapshotService.getSnapshotHistory(context);
  });
}

module.exports = Object.freeze({ registerSnapshotHandlers });
