function publicFailure(error) {
  const serviceUnavailable = error.code === 'AUTH_SERVICE_UNAVAILABLE';
  return Object.freeze({
    success: false,
    error: serviceUnavailable ? 'service_unavailable' : 'invalid_credentials',
  });
}

function registerAuthHandlers(ipcMain, authService) {
  ipcMain.handle('auth:login', async (_event, credentials) => {
    try {
      return Object.freeze({ success: true, user: await authService.login(credentials) });
    } catch (error) {
      return publicFailure(error);
    }
  });
  ipcMain.handle('auth:logout', async () => Object.freeze({ success: await authService.logout() }));
  ipcMain.handle('auth:get-current-user', async () => authService.getCurrentUser());
}

module.exports = Object.freeze({ registerAuthHandlers });
