const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const DATA_DIR = app.getPath('userData');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

const DEFAULT_SETTINGS = {
  gameDirectory: path.join(app.getPath('appData'), '.minecraft-flux'),
  memory: 4096,
  selectedVersion: 'latest-release',
  resolution: '1280x720'
};

async function readSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(await fs.readFile(SETTINGS_FILE, 'utf8')) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function writeSettings(settings) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
  return settings;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#0b0d13',
    title: 'FluxLauncher',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

ipcMain.handle('settings:read', () => readSettings());
ipcMain.handle('settings:write', async (_event, incoming) => {
  const current = await readSettings();
  const next = {
    ...current,
    memory: Math.max(1024, Math.min(32768, Number(incoming.memory) || 4096)),
    selectedVersion: String(incoming.selectedVersion || current.selectedVersion),
    gameDirectory: String(incoming.gameDirectory || current.gameDirectory),
    resolution: String(incoming.resolution || current.resolution)
  };
  return writeSettings(next);
});

ipcMain.handle('versions:list', async () => {
  const response = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  if (!response.ok) throw new Error(`Minecraft version manifest error: ${response.status}`);
  const manifest = await response.json();
  return {
    latest: manifest.latest,
    versions: manifest.versions
      .filter(v => v.type === 'release')
      .slice(0, 40)
      .map(v => ({ id: v.id, type: v.type, releaseTime: v.releaseTime }))
  };
});

ipcMain.handle('app:openExternal', async (_event, url) => {
  if (typeof url !== 'string' || !/^https:\/\/(www\.)?(minecraft\.net|microsoft\.com)\//i.test(url)) {
    throw new Error('Blocked external URL');
  }
  await shell.openExternal(url);
  return true;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});