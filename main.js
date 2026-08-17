const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const isDevelopment = process.argv.includes('--dev');
let mainWindow = null;

// En développement, isole le cache Chromium dans le dossier temporaire du système.
// Cela évite les conflits de cache entre lancements Electron sans affecter les données métier.
if (!app.isPackaged) {
  app.setPath('sessionData', path.join(app.getPath('temp'), 'com-dev-kpi', 'session-data'));
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 640,
    minHeight: 560,
    show: false,
    backgroundColor: '#F7F9F5',
    title: 'Com&Dev KPI',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDevelopment) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

ipcMain.handle('app:get-info', () => ({
  name: app.getName(),
  version: app.getVersion(),
  platform: process.platform,
}));

ipcMain.handle('dashboard:refresh', async () => ({
  success: true,
  synchronizedAt: new Date().toISOString(),
}));

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
