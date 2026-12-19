const { app, BrowserWindow, ipcMain, dialog, session, Tray, Menu, nativeImage, globalShortcut, shell } = require('electron');
const { autoUpdater } = require('electron-updater');

// Keep audio/video playing smoothly when switching to another app or minimizing
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.flac', '.aac', '.m4a', '.ogg', '.opus', '.wma']);
const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.webm', '.avi', '.mov', '.m4v']);

function buildMediaItem(filePath) {
  try {
    const ext = path.extname(filePath).toLowerCase();
    const isAudio = AUDIO_EXTS.has(ext);
    const isVideo = VIDEO_EXTS.has(ext);
    if (!isAudio && !isVideo) return null;

    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return null;

    const fileName = path.basename(filePath);
    const title = path.basename(filePath, ext) || fileName;
    const album = path.basename(path.dirname(filePath)) || 'Local Media';
    const id = 'local-' + crypto.createHash('md5').update(filePath).digest('hex');

    return {
      id,
      title,
      artist: 'Local Media',
      album,
      duration: 0,
      filePath,
      fileName,
      fileSize: stat.size,
      format: ext.slice(1),
      type: isVideo ? 'video' : 'audio',
      dateAdded: new Date().toISOString(),
    };
  } catch (_) {
    return null;
  }
}

function scanDirectory(dirPath, depth = 0, out = []) {
  if (depth > 5) return out;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        scanDirectory(fullPath, depth + 1, out);
      } else if (entry.isFile()) {
        const item = buildMediaItem(fullPath);
        if (item) out.push(item);
      }
    }
  } catch (_) {}
  return out;
}

let mainWindow = null;
let localServer = null;
let tray = null;
let isQuitting = false;
let backendUrl = 'http://127.0.0.1:5000';

function findMediaArg(argv = []) {
  for (const arg of argv) {
    if (!arg || arg.startsWith('-')) continue;
    const ext = path.extname(arg).toLowerCase();
    if ((AUDIO_EXTS.has(ext) || VIDEO_EXTS.has(ext)) && fs.existsSync(arg)) {
      return arg;
    }
  }
  return null;
}

let pendingOpenFilePath = findMediaArg(process.argv.slice(1));

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', (_, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      const filePath = findMediaArg(commandLine.slice(1));
      if (filePath) {
        const item = buildMediaItem(filePath);
        if (item) mainWindow.webContents.send('open-external-file', item);
      }
    }
  });
}

function logStartupError(err) {
  try {
    const logPath = path.join(app.getPath('userData'), 'startup.log');
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${err?.stack || err}\n`);
  } catch (_) {}
}

async function startLocalBackend() {
  process.env.DOWNLOADS_DIR = path.join(app.getPath('music'), 'Music Hub Downloads');
  const baseDir = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked')
    : path.join(__dirname, '..');
  const serverPath = path.join(baseDir, 'backend', 'server.js');
  const { startServer } = await import(pathToFileURL(serverPath).href);
  const { server, port } = await startServer({
    port: 0, // Automatic free localhost port — zero port conflicts
    userDataDir: app.getPath('userData'),
  });
  localServer = server;
  backendUrl = `http://127.0.0.1:${port}`;
  process.env.ELECTRON_BACKEND_URL = backendUrl;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 620,
    frame: false,
    show: true,
    backgroundColor: '#07080d',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  const indexHtml = path.join(__dirname, '..', 'frontend', 'dist', 'index.html');
  mainWindow.loadFile(indexHtml).catch((err) => logStartupError(err));

  mainWindow.webContents.once('did-finish-load', () => {
    if (pendingOpenFilePath) {
      const item = buildMediaItem(pendingOpenFilePath);
      pendingOpenFilePath = null;
      if (item) mainWindow.webContents.send('open-external-file', item);
    }
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  if (tray) return;
  const iconPath = path.join(__dirname, 'icon.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Music Hub Studio');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Music Hub Studio',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    { label: 'Play / Pause', click: () => mainWindow?.webContents.send('tray:action', 'toggle-play') },
    { label: 'Next Track',   click: () => mainWindow?.webContents.send('tray:action', 'next') },
    { label: 'Prev Track',   click: () => mainWindow?.webContents.send('tray:action', 'prev') },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) mainWindow.focus();
    else mainWindow.show();
  });
}

ipcMain.on('get-backend-url', (event) => {
  event.returnValue = backendUrl;
});
ipcMain.handle('dialog:openFiles', async () => {
  if (!mainWindow) return [];
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Music or Video Files',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Media Files', extensions: ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'mp4', 'mkv', 'webm', 'avi', 'mov', 'm4v'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (res.canceled || !res.filePaths?.length) return [];
  return res.filePaths.map(buildMediaItem).filter(Boolean);
});
ipcMain.handle('dialog:openFolder', async () => {
  if (!mainWindow) return [];
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Music Folder',
    properties: ['openDirectory'],
  });
  if (res.canceled || !res.filePaths?.length) return [];
  return scanDirectory(res.filePaths[0]);
});
ipcMain.handle('dialog:selectDirectory', async () => {
  if (!mainWindow) return null;
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose Downloads Folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (res.canceled || !res.filePaths?.length) return null;
  return res.filePaths[0];
});
ipcMain.handle('system:openDefaultApps', async () => {
  await shell.openExternal('ms-settings:defaultapps');
  return true;
});
ipcMain.handle('system:openExternal', async (_, url) => {
  if (typeof url === 'string' && /^https:\/\//i.test(url)) {
    await shell.openExternal(url);
    return true;
  }
  return false;
});
ipcMain.handle('updater:getVersion', () => app.getVersion());
ipcMain.handle('updater:check', async () => {
  if (!app.isPackaged) {
    return { ok: false, dev: true, message: 'Auto-update works only in the installed Windows app.' };
  }
  try {
    const res = await autoUpdater.checkForUpdates();
    return { ok: true, version: res?.updateInfo?.version || app.getVersion() };
  } catch (err) {
    return { ok: false, message: err?.message || 'Could not check for updates.' };
  }
});
ipcMain.handle('updater:install', () => {
  if (!app.isPackaged) return false;
  isQuitting = true;
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
  return true;
});
ipcMain.on('win:minimize', () => mainWindow?.minimize());
ipcMain.on('win:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('win:close', () => mainWindow?.hide());
ipcMain.on('win:reload', () => mainWindow?.webContents.reload());

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_, permission, callback) => {
    callback(permission === 'media' || permission === 'microphone' || permission === 'fullscreen');
  });
  try {
    await startLocalBackend();
  } catch (err) {
    logStartupError(err);
  }
  createWindow();
  createTray();

  if (app.isPackaged) {
    try {
      const sendStatus = (payload) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('updater:status', payload);
        }
      };
      autoUpdater.autoDownload = true;
      autoUpdater.autoInstallOnAppQuit = true;
      autoUpdater.on('checking-for-update', () => sendStatus({ status: 'checking' }));
      autoUpdater.on('update-available', (info) => sendStatus({ status: 'available', version: info?.version }));
      autoUpdater.on('update-not-available', (info) => sendStatus({ status: 'up-to-date', version: info?.version || app.getVersion() }));
      autoUpdater.on('download-progress', (p) => sendStatus({ status: 'downloading', percent: Math.round(p?.percent || 0) }));
      autoUpdater.on('update-downloaded', (info) => sendStatus({ status: 'downloaded', version: info?.version }));
      autoUpdater.on('error', (err) => {
        logStartupError(err);
        sendStatus({ status: 'error', message: err?.message || 'Update check failed' });
      });
      autoUpdater.checkForUpdatesAndNotify().catch((err) => logStartupError(err));
    } catch (err) {
      logStartupError(err);
    }
  }

  // Silent background auto-update for yt-dlp (once per 24h) so YouTube 403s stay permanently fixed
  try {
    const stampPath = path.join(app.getPath('userData'), 'ytdlp-last-update.txt');
    const lastTs = fs.existsSync(stampPath) ? Number(fs.readFileSync(stampPath, 'utf8')) || 0 : 0;
    if (Date.now() - lastTs > 24 * 60 * 60 * 1000) {
      setTimeout(() => {
        fetch(`${backendUrl}/api/online/update-engine`, { method: 'POST' })
          .then((r) => {
            if (r.ok) fs.writeFileSync(stampPath, String(Date.now()), 'utf8');
          })
          .catch(() => {});
      }, 15000);
    }
  } catch (_) {}

  try {
    globalShortcut.register('MediaPlayPause', () => mainWindow?.webContents.send('tray:action', 'toggle-play'));
    globalShortcut.register('MediaNextTrack', () => mainWindow?.webContents.send('tray:action', 'next'));
    globalShortcut.register('MediaPreviousTrack', () => mainWindow?.webContents.send('tray:action', 'prev'));
  } catch (_) {}

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('will-quit', () => {
  try { globalShortcut.unregisterAll(); } catch (_) {}
});

app.on('before-quit', () => {
  isQuitting = true;
  if (localServer) {
    try { localServer.close(); } catch (_) {}
  }
});

app.on('window-all-closed', () => {
  if (localServer) {
    try { localServer.close(); } catch (_) {}
  }
  if (process.platform !== 'darwin') app.quit();
});
