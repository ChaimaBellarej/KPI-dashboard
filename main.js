const { app, BrowserWindow, ipcMain, nativeImage } = require('electron');
const path = require('path');
const dataProvider = require('./src/main/providers/dataProvider');
const { registerDataHandlers } = require('./src/main/ipc/dataHandlers');

const isDevelopment = process.argv.includes('--dev');
const appIconPath = path.join(
  __dirname,
  'src',
  'assets',
  'icons',
  process.platform === 'win32' ? 'kpi.ico' : 'kpi.png',
);
let mainWindow = null;

if (!app.isPackaged) {
  app.setPath('sessionData', path.join(app.getPath('temp'), 'com-dev-kpi', 'session-data'));
}

function createMainWindow() {
  const windowIcon = nativeImage.createFromPath(appIconPath);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 640,
    minHeight: 560,
    show: false,
    backgroundColor: '#F7F9F5',
    title: 'Com&Dev KPI',
    icon: windowIcon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  if (process.platform === 'win32' || process.platform === 'linux') {
    mainWindow.setIcon(windowIcon);
  }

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

registerDataHandlers(ipcMain, dataProvider);

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.comanddev.kpidashboard');
  }
  if (process.platform === 'darwin') {
    app.dock.setIcon(appIconPath);
  }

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
