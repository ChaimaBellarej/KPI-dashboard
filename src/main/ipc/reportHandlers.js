function registerReportHandlers(ipcMain, sprintReportPdfService, authService, BrowserWindow) {
  ipcMain.handle('reports:export-sprint-pdf', async (event, report) => {
    authService.requireAuthenticated();
    try {
      const parentWindow = BrowserWindow.fromWebContents(event.sender);
      return await sprintReportPdfService.exportSprintReport(report, parentWindow);
    } catch (error) {
      const code = error.code || 'REPORT_EXPORT_FAILED';
      console.error(`[Report] ${code}: ${error.message}`);
      return Object.freeze({ success: false, cancelled: false, error: code });
    }
  });
}

module.exports = Object.freeze({ registerReportHandlers });
