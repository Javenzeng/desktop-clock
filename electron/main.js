import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeImage, nativeTheme, screen, shell, Tray } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import store from './services/store.js';
import { startScheduler, scheduleNext } from './services/alarm-scheduler.js';
import { findNextAlarm } from './services/alarm-occurrence.js';
import { initCountdownScheduler, schedule as scheduleCountdown, cancel as cancelCountdown } from './services/countdown-scheduler.js';
import {
  FULL_MIN_HEIGHT,
  FULL_MIN_WIDTH,
  createDockPlacement,
  getDockBounds,
  getDockSize,
  interpolateBounds,
  keepBoundsVisible,
  snapDockBounds,
} from './services/window-layout.js';
import { buildDeveloperMailto, DEVELOPER_EMAIL } from './services/contact.js';
import { getTitleBarOverlay } from './services/titlebar-theme.js';
import { getWindowsTaskbarDetails, getWindowIconExtension } from './services/window-icon.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ID = 'com.j.desktopclock';
const STORE_KEYS = new Set(['settings', 'alarms', 'worldClocks', 'countdown']);
const TABS = new Set(['world', 'countdown', 'alarm', 'settings']);
const RENDERER_FILE = path.resolve(__dirname, '../dist/index.html');
const DEFAULT_BOUNDS = { width: 900, height: 790 };
const DOCK_ANIMATION_MS = 230;

let mainWindow;
let dockWindow;
let tray;
let isQuitting = false;
let dockVisualMode = 'dial';
let dockPinned = false;
let dockAnimationToken = 0;
let pendingMainTab = 'world';
let dockDragState = null;

function isTrustedSender(event) {
  const rawUrl = event.senderFrame?.url || event.sender.getURL();
  try {
    const url = new URL(rawUrl);
    if (app.isPackaged) {
      if (url.protocol !== 'file:') return false;
      const cleanUrl = new URL(url.href);
      cleanUrl.search = '';
      cleanUrl.hash = '';
      return path.resolve(fileURLToPath(cleanUrl)) === RENDERER_FILE;
    }
    const devUrl = new URL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173');
    return url.origin === devUrl.origin;
  } catch {
    return false;
  }
}

function getSenderWindow(event) {
  if (!isTrustedSender(event)) throw new Error('UNTRUSTED_SENDER');
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) throw new Error('INVALID_WINDOW');
  return win;
}

function getWindowKind(win) {
  if (win === dockWindow) return 'dock';
  return 'main';
}

function getRuntimeIconPath(extension = 'png') {
  return app.isPackaged
    ? path.join(process.resourcesPath, `icon.${extension}`)
    : path.join(__dirname, `../build/icon.${extension}`);
}

function getRuntimeWindowIconPath() {
  return getRuntimeIconPath(getWindowIconExtension(process.platform));
}

function applyRuntimeWindowIcon(win) {
  if (process.platform !== 'win32' || !win || win.isDestroyed()) return;
  const icon = nativeImage.createFromPath(getRuntimeWindowIconPath());
  if (!icon.isEmpty()) win.setIcon(icon);
  const taskbarDetails = getWindowsTaskbarDetails({
    platform: process.platform,
    appId: APP_ID,
    appName: 'Desktop Clock',
    runtimeIconPath: getRuntimeWindowIconPath(),
    executablePath: process.execPath,
    portableExecutableFile: process.env.PORTABLE_EXECUTABLE_FILE,
  });
  if (taskbarDetails) win.setAppDetails(taskbarDetails);
}

function normalizeOpacity(value) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0.6, value)) : 1;
}

function applyMainWindowSettings(settings = store.get('settings')) {
  if (!mainWindow || mainWindow.isDestroyed() || !settings) return;
  mainWindow.setAlwaysOnTop(Boolean(settings.alwaysOnTop));
  try {
    mainWindow.setOpacity(normalizeOpacity(settings.windowOpacity));
  } catch (error) {
    console.error('Failed to apply window opacity', error);
  }
}

function sendToWindow(win, channel, ...args) {
  if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
    win.webContents.send(channel, ...args);
  }
}

function broadcast(channel, ...args) {
  for (const win of [mainWindow, dockWindow]) sendToWindow(win, channel, ...args);
}

function broadcastStoreChanged(key) {
  broadcast('store-changed', key);
}

function loadRenderer(win, kind) {
  if (!app.isPackaged && process.env.VITE_DEV_SERVER_URL) {
    const url = new URL(process.env.VITE_DEV_SERVER_URL);
    url.searchParams.set('window', kind);
    return win.loadURL(url.toString());
  }
  return win.loadFile(RENDERER_FILE, { query: { window: kind } });
}

function showWhenReady(win, focus = true) {
  if (!win || win.isDestroyed()) return;
  const show = () => {
    if (win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    if (focus) win.focus();
  };
  if (win.webContents.isLoadingMainFrame()) win.webContents.once('did-finish-load', show);
  else show();
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;

  const options = {
    width: DEFAULT_BOUNDS.width,
    height: DEFAULT_BOUNDS.height,
    minWidth: FULL_MIN_WIDTH,
    minHeight: FULL_MIN_HEIGHT,
    titleBarStyle: 'hidden',
    roundedCorners: true,
    thickFrame: true,
    backgroundColor: '#0b0c0f',
    icon: getRuntimeWindowIconPath(),
    title: `Desktop Clock · J · v${app.getVersion()}`,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  };

  if (process.platform !== 'darwin') {
    const preferredTheme = store.get('settings')?.theme;
    const resolvedTheme = preferredTheme === 'light' || preferredTheme === 'dark'
      ? preferredTheme
      : nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
    options.titleBarOverlay = getTitleBarOverlay(resolvedTheme);
  }
  if (process.platform === 'win32') options.backgroundMaterial = 'mica';

  const win = new BrowserWindow(options);
  applyRuntimeWindowIcon(win);
  win.__desktopClockKind = 'main';
  mainWindow = win;
  applyMainWindowSettings();

  win.on('maximize', () => sendToWindow(win, 'window-maximized-change', true));
  win.on('unmaximize', () => sendToWindow(win, 'window-maximized-change', false));
  win.on('close', event => {
    if (isQuitting) return;
    event.preventDefault();
    win.hide();
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = undefined;
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  void loadRenderer(win, 'main').then(() => applyRuntimeWindowIcon(win));
  return win;
}

function createDockWindow() {
  if (dockWindow && !dockWindow.isDestroyed()) return dockWindow;

  const win = new BrowserWindow({
    width: 118,
    height: 118,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    roundedCorners: false,
    resizable: false,
    ...(process.platform === 'win32' ? { thickFrame: false } : {}),
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    icon: getRuntimeWindowIconPath(),
    title: `Desktop Clock Dock · J · v${app.getVersion()}`,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  applyRuntimeWindowIcon(win);
  win.__desktopClockKind = 'dock';
  dockWindow = win;
  win.setAlwaysOnTop(true);
  try {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch (error) {
    console.warn('Visible-on-all-workspaces is unavailable', error);
  }
  win.on('will-resize', event => event.preventDefault());
  win.on('close', event => {
    if (isQuitting) return;
    event.preventDefault();
    win.hide();
  });
  win.on('closed', () => {
    if (dockWindow === win) dockWindow = undefined;
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  void loadRenderer(win, 'dock').then(() => applyRuntimeWindowIcon(win));
  return win;
}

function getStoredDockDisplay(settings = store.get('settings')) {
  const displayId = settings?.dockPlacement?.displayId;
  if (!displayId) return undefined;
  return screen.getAllDisplays().find(display => String(display.id) === displayId);
}

function getCurrentDisplayForDock(settings = store.get('settings')) {
  if (dockWindow && !dockWindow.isDestroyed() && dockWindow.isVisible()) {
    return screen.getDisplayMatching(dockWindow.getBounds());
  }
  const storedDisplay = getStoredDockDisplay(settings);
  if (storedDisplay) return storedDisplay;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
    return screen.getDisplayMatching(mainWindow.getBounds());
  }
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
}

function setDockVisualState(mode, pinned = dockPinned) {
  dockVisualMode = mode;
  dockPinned = Boolean(pinned);
  sendToWindow(dockWindow, 'dock-state-change', {
    mode: dockVisualMode,
    pinned: dockPinned,
    side: store.get('settings')?.dockSide || 'right',
  });
}

function setDockBoundsImmediately(mode = dockVisualMode) {
  if (!dockWindow || dockWindow.isDestroyed()) return;
  const settings = store.get('settings');
  const display = getCurrentDisplayForDock(settings);
  const target = getDockBounds(
    display.workArea,
    settings?.dockSide || 'right',
    mode,
    dockWindow.getBounds(),
    settings?.dockPlacement || null,
  );
  dockWindow.setBounds(target, false);
}

function animateDock(mode) {
  if (!dockWindow || dockWindow.isDestroyed()) return Promise.resolve(false);
  const token = ++dockAnimationToken;
  const settings = store.get('settings');
  const display = getCurrentDisplayForDock(settings);
  const from = dockWindow.getBounds();
  const target = getDockBounds(
    display.workArea,
    settings?.dockSide || 'right',
    mode,
    from,
    settings?.dockPlacement || null,
  );
  setDockVisualState(mode, dockPinned);

  if (settings?.reduceMotion) {
    dockWindow.setBounds(target, false);
    return Promise.resolve(true);
  }

  return new Promise(resolve => {
    const startedAt = Date.now();
    const step = () => {
      if (token !== dockAnimationToken || !dockWindow || dockWindow.isDestroyed()) {
        resolve(false);
        return;
      }
      const progress = Math.min(1, (Date.now() - startedAt) / DOCK_ANIMATION_MS);
      dockWindow.setBounds(interpolateBounds(from, target, progress), false);
      if (progress < 1) setTimeout(step, 16);
      else resolve(true);
    };
    step();
  });
}

function persistDockPlacement(bounds = dockWindow?.getBounds()) {
  if (!bounds || !dockWindow || dockWindow.isDestroyed()) return { ok: false, error: 'INVALID_DATA' };
  const display = screen.getDisplayMatching(bounds);
  const expectedSize = getDockSize(display.workArea, dockVisualMode);
  const normalized = {
    x: bounds.x,
    y: bounds.y,
    width: expectedSize.width,
    height: expectedSize.height,
  };
  const snapped = snapDockBounds(normalized, display.workArea);
  dockWindow.setBounds(snapped, false);
  const placement = createDockPlacement(snapped, display.workArea, display.id);
  const result = store.patch('settings', { dockPlacement: placement });
  if (result.ok) broadcastStoreChanged('settings');
  return result;
}

function beginDockDrag(event) {
  if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
  dockAnimationToken += 1;
  const cursor = screen.getCursorScreenPoint();
  dockDragState = {
    startCursor: cursor,
    startBounds: dockWindow.getBounds(),
  };
  return { ok: true };
}

function moveDockDrag(event) {
  if (!isTrustedSender(event) || !dockDragState || !dockWindow || dockWindow.isDestroyed()) return;
  if (BrowserWindow.fromWebContents(event.sender) !== dockWindow) return;
  const cursor = screen.getCursorScreenPoint();
  // Preserve the starting size on every move so Windows/DPI movement rounding cannot accumulate into resize drift.
  dockWindow.setBounds({
    x: Math.round(dockDragState.startBounds.x + (cursor.x - dockDragState.startCursor.x)),
    y: Math.round(dockDragState.startBounds.y + (cursor.y - dockDragState.startCursor.y)),
    width: dockDragState.startBounds.width,
    height: dockDragState.startBounds.height,
  }, false);
}

function endDockDrag(event, persist = true) {
  if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
  const activeDrag = dockDragState;
  dockDragState = null;
  if (!persist && activeDrag && dockWindow && !dockWindow.isDestroyed()) {
    dockWindow.setBounds(activeDrag.startBounds, false);
    return { ok: true };
  }
  return persist ? persistDockPlacement() : { ok: true };
}

function persistLastWindowMode(mode) {
  const settings = store.get('settings');
  if (!settings || settings.lastWindowMode === mode) return;
  const result = store.patch('settings', { lastWindowMode: mode });
  if (result.ok) broadcastStoreChanged('settings');
}

function enterDockMode() {
  const dock = createDockWindow();
  dockPinned = false;
  dockVisualMode = 'dial';
  setDockBoundsImmediately('dial');
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
  setDockVisualState('dial', false);
  showWhenReady(dock, false);
  persistLastWindowMode('dock');
  return true;
}

function sendMainTabWhenReady(win, tab) {
  const send = () => sendToWindow(win, 'app-open-tab', tab);
  if (win.webContents.isLoadingMainFrame()) win.webContents.once('did-finish-load', send);
  else send();
}

function openMainWindow(tab = 'world') {
  const targetTab = TABS.has(tab) ? tab : 'world';
  pendingMainTab = targetTab;
  if (dockWindow && !dockWindow.isDestroyed()) dockWindow.hide();
  const win = createMainWindow();
  showWhenReady(win, true);
  sendMainTabWhenReady(win, targetTab);
  persistLastWindowMode('full');
  return true;
}

function openSettings() {
  return openMainWindow('settings');
}

function getMenuLabels() {
  const isEnglish = store.get('settings')?.locale === 'en-US';
  return isEnglish
    ? {
        full: 'Open full interface',
        dock: 'Enter dock mode',
        settings: 'Settings',
        quit: 'Quit',
        tooltip: 'Desktop Clock · J',
      }
    : {
        full: '打开完整界面',
        dock: '进入停靠模式',
        settings: '设置',
        quit: '退出',
        tooltip: '桌面时钟 · J',
      };
}

function buildAppMenu() {
  const labels = getMenuLabels();
  return Menu.buildFromTemplate([
    { label: labels.full, click: () => openMainWindow('world') },
    { label: labels.dock, click: () => enterDockMode() },
    { label: labels.settings, click: () => openSettings() },
    { type: 'separator' },
    {
      label: labels.quit,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
}

function refreshTrayMenu() {
  if (!tray) return;
  const labels = getMenuLabels();
  tray.setToolTip(labels.tooltip);
  tray.setContextMenu(buildAppMenu());
}

function createTray() {
  if (tray) return tray;
  const source = getRuntimeIconPath(process.platform === 'win32' ? 'ico' : 'png');
  const image = nativeImage.createFromPath(source);
  tray = new Tray(image);
  refreshTrayMenu();
  tray.on('click', () => openMainWindow('world'));
  tray.on('double-click', () => openMainWindow('world'));
  return tray;
}

function handleSettingsChanged() {
  applyMainWindowSettings();
  refreshTrayMenu();
  if (dockWindow && !dockWindow.isDestroyed() && dockWindow.isVisible()) {
    setDockBoundsImmediately(dockVisualMode);
    setDockVisualState(dockVisualMode, dockPinned);
  }
}

function registerIpcHandlers() {
  ipcMain.handle('app-get-version', event => isTrustedSender(event) ? app.getVersion() : '0.0.0');
  ipcMain.handle('app-get-window-kind', event => getWindowKind(getSenderWindow(event)));
  ipcMain.handle('app-contact-developer', async event => {
    getSenderWindow(event);
    try {
      await shell.openExternal(buildDeveloperMailto(app.getVersion()));
      return { ok: true };
    } catch (error) {
      console.error('Failed to open developer email', error);
      return { ok: false, error: 'WRITE_FAILED' };
    }
  });
  ipcMain.handle('app-copy-developer-email', event => {
    getSenderWindow(event);
    try {
      clipboard.writeText(DEVELOPER_EMAIL);
      return { ok: true };
    } catch (error) {
      console.error('Failed to copy developer email', error);
      return { ok: false, error: 'WRITE_FAILED' };
    }
  });

  ipcMain.on('window-minimize', event => getSenderWindow(event).minimize());
  ipcMain.on('window-toggle-maximize', event => {
    const win = getSenderWindow(event);
    if (win !== mainWindow) return;
    if (win.isMaximized()) win.unmaximize(); else win.maximize();
  });
  ipcMain.handle('window-is-maximized', event => getSenderWindow(event).isMaximized());
  ipcMain.on('window-close', event => getSenderWindow(event).hide());
  ipcMain.on('window-set-always-on-top', (event, flag) => {
    if (typeof flag !== 'boolean') return;
    const win = getSenderWindow(event);
    if (win === mainWindow) win.setAlwaysOnTop(flag);
  });
  ipcMain.on('window-set-theme', (event, theme) => {
    const win = getSenderWindow(event);
    const overlay = getTitleBarOverlay(theme);
    if (win !== mainWindow || !overlay || process.platform === 'darwin') return;
    win.setTitleBarOverlay(overlay);
    win.setBackgroundColor(theme === 'light' ? '#F9F7FF' : '#111219');
  });
  ipcMain.handle('window-is-always-on-top', event => getSenderWindow(event).isAlwaysOnTop());
  ipcMain.handle('window-set-opacity', (event, value) => {
    if (!Number.isFinite(value) || value < 0.6 || value > 1) return { ok: false, error: 'INVALID_DATA' };
    const win = getSenderWindow(event);
    if (win !== mainWindow) return { ok: false, error: 'INVALID_DATA' };
    try {
      win.setOpacity(value);
      return { ok: true };
    } catch (error) {
      console.error('Failed to preview window opacity', error);
      return { ok: false, error: 'WRITE_FAILED' };
    }
  });
  ipcMain.handle('window-enter-dock', event => {
    getSenderWindow(event);
    return { ok: enterDockMode() };
  });
  ipcMain.handle('window-open-full', (event, tab) => {
    getSenderWindow(event);
    return { ok: openMainWindow(tab) };
  });
  ipcMain.handle('window-open-settings', event => {
    getSenderWindow(event);
    return { ok: openSettings() };
  });
  ipcMain.handle('menu-show-app', event => {
    const win = getSenderWindow(event);
    buildAppMenu().popup({ window: win });
    return { ok: true };
  });

  ipcMain.handle('dock-get-state', event => {
    getSenderWindow(event);
    return {
      mode: dockVisualMode,
      pinned: dockPinned,
      side: store.get('settings')?.dockSide || 'right',
    };
  });
  ipcMain.handle('dock-expand', event => {
    if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
    void animateDock('panel');
    return { ok: true };
  });
  ipcMain.handle('dock-collapse', event => {
    if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
    if (dockPinned) return { ok: true };
    void animateDock('dial');
    return { ok: true };
  });
  ipcMain.handle('dock-set-pinned', (event, pinned) => {
    if (getSenderWindow(event) !== dockWindow || typeof pinned !== 'boolean') return { ok: false, error: 'INVALID_DATA' };
    dockPinned = pinned;
    if (pinned && dockVisualMode !== 'panel') void animateDock('panel');
    else setDockVisualState(dockVisualMode, dockPinned);
    return { ok: true };
  });
  ipcMain.handle('dock-drag-start', event => beginDockDrag(event));
  ipcMain.on('dock-drag-move', event => moveDockDrag(event));
  ipcMain.handle('dock-drag-end', event => endDockDrag(event, true));
  ipcMain.handle('dock-drag-cancel', event => endDockDrag(event, false));

  ipcMain.handle('store-get', (event, key) => {
    if (!isTrustedSender(event) || !STORE_KEYS.has(key)) return null;
    return store.get(key);
  });
  ipcMain.handle('store-set', (event, key, value) => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    if (!STORE_KEYS.has(key)) return { ok: false, error: 'INVALID_KEY' };
    const result = store.set(key, value);
    if (result.ok) {
      if (key === 'alarms') scheduleNext();
      if (key === 'settings') handleSettingsChanged();
      broadcastStoreChanged(key);
    }
    return result;
  });
  ipcMain.handle('store-patch', (event, key, value) => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    const result = store.patch(key, value);
    if (result.ok && key === 'settings') {
      handleSettingsChanged();
      broadcastStoreChanged(key);
    }
    return result;
  });

  ipcMain.handle('alarms-get-next', event => {
    if (!isTrustedSender(event)) return null;
    const next = findNextAlarm(store.get('alarms') || [], new Date());
    return next ? { id: next.alarm.id, timeMs: next.timeMs } : null;
  });

  ipcMain.handle('world-clocks-reorder', (event, payload) => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, error: 'INVALID_DATA' };
    }
    const { activeId, beforeId } = payload;
    const result = store.reorderWorldClocks(activeId, beforeId);
    if (result.ok) broadcastStoreChanged('worldClocks');
    return result;
  });

  ipcMain.handle('countdown-schedule', (event, state) => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    const result = scheduleCountdown(state);
    if (result.ok) broadcastStoreChanged('countdown');
    return result;
  });
  ipcMain.handle('countdown-cancel', event => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    cancelCountdown();
    broadcastStoreChanged('countdown');
    return { ok: true };
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => openMainWindow('world'));

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID);
    registerIpcHandlers();
    createTray();
    initCountdownScheduler({
      onNotificationClick: tab => openMainWindow(tab),
      onTriggered: () => broadcast('countdown-triggered'),
    });
    startScheduler({
      onNotificationClick: tab => openMainWindow(tab),
      onTriggered: alarm => broadcast('alarm-triggered', alarm),
    });

    const settings = store.get('settings');
    const startupMode = settings?.startupMode === 'last'
      ? settings.lastWindowMode
      : settings?.startupMode;
    if (startupMode === 'dock') enterDockMode();
    else openMainWindow(pendingMainTab);

    screen.on('display-metrics-changed', () => {
      if (dockWindow && !dockWindow.isDestroyed() && dockWindow.isVisible()) setDockBoundsImmediately(dockVisualMode);
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMaximized()) {
        const display = screen.getDisplayMatching(mainWindow.getBounds());
        mainWindow.setBounds(keepBoundsVisible(mainWindow.getBounds(), display.workArea));
      }
    });

    app.on('activate', () => openMainWindow('world'));
  });
}

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  // Keep the application alive for the system tray.
});
