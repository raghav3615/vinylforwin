/**
 * Vinyl for Windows — Main Electron Process
 * 
 * Creates a desktop-level transparent window with a turntable visualization
 * that follows Spotify & Apple Music playback. Includes system tray controls and settings.
 */

const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// ── Ensure native backend executable path is resolved correctly when packaged in ASAR ──
const backendExecutablePath = path.join(
  __dirname,
  '..',
  'node_modules',
  'windows-media-sessions',
  'bin',
  'win-x64',
  'windows-media-sessions-backend.exe'
).replace('app.asar', 'app.asar.unpacked');

if (fs.existsSync(backendExecutablePath)) {
  process.env.WINDOWS_MEDIA_SESSIONS_BACKEND = backendExecutablePath;
}

const MusicDetector = require('./music-detector');

// ── App State ──
let mainWindow = null;
let settingsWindow = null;
let tray = null;
let detector = null;
let isClickThrough = true;
let isVisible = true;
let progressTimer = null;

// ── Settings Persistence ──
const userDataPath = app.getPath('userData');
const settingsFile = path.join(userDataPath, 'vinyl-settings.json');

const defaultSettings = {
  scale: 100,
  opacity: 100,
  showTrackInfo: true,
  showAlbumSleeve: true,
  clickThrough: false,
  launchAtStartup: true,
  pollInterval: 2000,
  setupID: 'classicDeck',
  wallpaperEnabled: true,
  bounds: null
};

let settings = { ...defaultSettings };

function loadSettings() {
  try {
    if (fs.existsSync(settingsFile)) {
      const data = fs.readFileSync(settingsFile, 'utf8');
      settings = { ...defaultSettings, ...JSON.parse(data) };
    }
  } catch (err) {
    console.error('[Vinyl] Failed to load settings:', err.message);
  }
  isClickThrough = settings.clickThrough;
  try {
    app.setLoginItemSettings({
      openAtLogin: settings.launchAtStartup,
      path: process.execPath,
      args: []
    });
  } catch (err) {
    console.error('[Vinyl] Failed to set login item settings:', err.message);
  }
}

function saveSettings() {
  try {
    fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2), 'utf8');
    app.setLoginItemSettings({
      openAtLogin: settings.launchAtStartup,
      path: process.execPath,
      args: []
    });
  } catch (err) {
    console.error('[Vinyl] Failed to save settings:', err.message);
  }
}

// ── Single Instance Lock ──
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  return;
}

app.on('second-instance', () => {
  if (mainWindow && !isVisible) {
    toggleVisibility();
  }
});

// ── App Icon Paths ──
const appIconPath = path.join(__dirname, 'assets', 'icon.png');
const appIcoPath = path.join(__dirname, 'assets', 'icon.ico');
const trayIconPath = path.join(__dirname, 'assets', 'tray-icon.png');

// ── Tray Icon ──
function createVinylIcon() {
  if (fs.existsSync(trayIconPath)) {
    return nativeImage.createFromPath(trayIconPath);
  }
  if (fs.existsSync(appIconPath)) {
    return nativeImage.createFromPath(appIconPath).resize({ width: 32, height: 32 });
  }

  const size = 32;
  const buffer = Buffer.alloc(size * size * 4, 0);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;

      if (dist < 14) {
        if (dist < 3) {
          buffer[idx] = 40;
          buffer[idx + 1] = 36;
          buffer[idx + 2] = 32;
          buffer[idx + 3] = 255;
        } else if (dist < 5.5) {
          buffer[idx] = 201;
          buffer[idx + 1] = 173;
          buffer[idx + 2] = 138;
          buffer[idx + 3] = 255;
        } else {
          const groove = Math.sin(dist * 2.5) * 0.5 + 0.5;
          const base = 30 + groove * 15;
          buffer[idx] = base;
          buffer[idx + 1] = base;
          buffer[idx + 2] = base;
          buffer[idx + 3] = 255;
        }
      } else if (dist < 15) {
        buffer[idx] = 60;
        buffer[idx + 1] = 55;
        buffer[idx + 2] = 50;
        buffer[idx + 3] = 200;
      }
    }
  }

  return nativeImage.createFromBuffer(buffer, { width: size, height: size });
}

// ── Wallpaper Window ──
function createMainWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenW, height: screenH } = primaryDisplay.size;

  // Make the vinyl player exactly 50% of the full display
  const winWidth = Math.round(screenW * 0.50);
  const winHeight = Math.round(screenH * 0.50);

  let winX = settings.bounds?.x;
  let winY = settings.bounds?.y;

  if (winX === undefined || winY === undefined) {
    winX = Math.round(screenW - winWidth - 20);
    winY = Math.round(screenH - winHeight - 60);
  }

  mainWindow = new BrowserWindow({
    x: winX,
    y: winY,
    width: winWidth,
    height: winHeight,
    transparent: true,
    frame: false,
    hasShadow: false,
    skipTaskbar: true,
    resizable: false,
    movable: true,
    focusable: true,
    alwaysOnTop: false,
    show: false,
    icon: appIconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.showInactive();
    sendSettingsToRenderer();
    if (detector) {
      const track = detector.getCurrentTrack();
      if (track) {
        mainWindow.webContents.send('trackUpdate', track);
      }
      mainWindow.webContents.send('playbackState', detector.isPlaying);
    }
  });

  mainWindow.on('moved', () => {
    if (mainWindow) {
      const bounds = mainWindow.getBounds();
      settings.bounds = { x: bounds.x, y: bounds.y };
      saveSettings();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ── Dashboard Window ──
function createDashboardWindow() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 900,
    height: 720,
    resizable: true,
    minimizable: true,
    maximizable: true,
    skipTaskbar: false,
    title: 'Vinyl',
    icon: appIconPath,
    backgroundColor: '#1E1E21',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  settingsWindow.setMenu(null);
  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'dashboard.html'));

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

// ── Visibility & Click-through ──
function toggleVisibility() {
  isVisible = !isVisible;
  if (mainWindow) {
    if (isVisible) {
      mainWindow.showInactive();
    } else {
      mainWindow.hide();
    }
  }
  rebuildTrayMenu();
}

function toggleClickThrough() {
  isClickThrough = !isClickThrough;
  settings.clickThrough = isClickThrough;
  saveSettings();
  rebuildTrayMenu();
}

// ── System Tray ──
function rebuildTrayMenu() {
  const contextMenu = Menu.buildFromTemplate([
    {
      label: isVisible ? 'Hide Vinyl' : 'Show Vinyl',
      click: toggleVisibility
    },
    {
      label: isClickThrough ? 'Disable Click-through' : 'Enable Click-through',
      click: toggleClickThrough
    },
    { type: 'separator' },
    {
      label: 'Dashboard...',
      click: createDashboardWindow
    },
    { type: 'separator' },
    {
      label: 'Run at Startup',
      type: 'checkbox',
      checked: settings.launchAtStartup,
      click: (menuItem) => {
        settings.launchAtStartup = menuItem.checked;
        saveSettings();
      }
    },
    { type: 'separator' },
    {
      label: 'Quit Vinyl',
      click: () => app.quit()
    }
  ]);
  tray.setContextMenu(contextMenu);
}

// ── IPC Handlers ──
function setupIPC() {
  ipcMain.handle('getSettings', () => settings);
  ipcMain.handle('getCurrentTrack', () => ({
    track: detector ? detector.getCurrentTrack() : null,
    isPlaying: detector ? detector.isPlaying : false
  }));

  ipcMain.on('saveSettings', (_event, newSettings) => {
    settings = { ...settings, ...newSettings };
    saveSettings();
    sendSettingsToRenderer();

    if ('clickThrough' in newSettings) {
      isClickThrough = settings.clickThrough;
      rebuildTrayMenu();
    }

    if ('wallpaperEnabled' in newSettings) {
      isVisible = settings.wallpaperEnabled;
      if (mainWindow) {
        if (isVisible) {
          mainWindow.showInactive();
        } else {
          mainWindow.hide();
        }
      }
      rebuildTrayMenu();
    }

    if ('pollInterval' in newSettings && detector) {
      detector.stop();
      detector.start(settings.pollInterval);
    }
  });

  ipcMain.on('moveWindow', (_event, x, y) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setPosition(x, y);
    }
  });

  ipcMain.on('openExternal', (_event, url) => {
    shell.openExternal(url);
  });
}

function sendSettingsToRenderer() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('settingsUpdate', settings);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('settingsUpdate', settings);
  }
}

// ── Music Detection & Progress ──
function startMusicDetection() {
  detector = new MusicDetector();

  detector.on('trackChanged', (track) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('trackUpdate', track);
      if (settings.wallpaperEnabled && !isVisible) {
        isVisible = true;
        mainWindow.showInactive();
        rebuildTrayMenu();
      }
    }
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.webContents.send('trackUpdate', track);
    }
  });

  detector.on('playbackStateChanged', (isPlaying) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('playbackState', isPlaying);
      if (isPlaying && settings.wallpaperEnabled && !isVisible) {
        isVisible = true;
        mainWindow.showInactive();
        rebuildTrayMenu();
      }
    }
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.webContents.send('playbackState', isPlaying);
    }
  });

  detector.start(settings.pollInterval);

  progressTimer = setInterval(() => {
    if (mainWindow && !mainWindow.isDestroyed() && detector) {
      mainWindow.webContents.send('progressUpdate', {
        elapsed: detector.elapsedTime,
        isPlaying: detector.isPlaying
      });
    }
    if (settingsWindow && !settingsWindow.isDestroyed() && detector) {
      settingsWindow.webContents.send('progressUpdate', {
        elapsed: detector.elapsedTime,
        isPlaying: detector.isPlaying
      });
    }
  }, 1000);
}

// ── App Lifecycle ──
app.whenReady().then(() => {
  loadSettings();

  tray = new Tray(createVinylIcon());
  tray.setToolTip('Vinyl for Windows — Spotify & Apple Music Wallpaper');
  rebuildTrayMenu();

  createMainWindow();
  createDashboardWindow();
  setupIPC();
  startMusicDetection();
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});

app.on('before-quit', () => {
  if (detector) detector.stop();
  if (progressTimer) clearInterval(progressTimer);
});
