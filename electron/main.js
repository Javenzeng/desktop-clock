import { app, BrowserWindow, ipcMain, Menu, nativeImage, nativeTheme, screen, shell, Tray } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { nearestEdge, handleBounds, handleRegion, idleDelay, dialRegion } from './services/dock-idle.js';
import store from './services/store.js';
import { startScheduler, scheduleNext } from './services/alarm-scheduler.js';
import { findNextAlarm } from './services/alarm-occurrence.js';
import { initCountdownScheduler, performCountdown } from './services/countdown-scheduler.js';
import {
  FULL_MIN_HEIGHT,
  FULL_MIN_WIDTH,
  PANEL_HEIGHT,
  createDockPlacement,
  getDockBounds,
  getDockDragBounds,
  getDockSize,
  keepBoundsVisible,
  snapDockBounds,
} from './services/window-layout.js';
import { FEEDBACK_URL, PROJECT_HOME_URL } from './services/project-links.js';
import { getTitleBarOverlay } from './services/titlebar-theme.js';
import { getWindowsTaskbarDetails, getWindowIconExtension } from './services/window-icon.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ID = 'com.j.desktopclock';
const STORE_KEYS = new Set(['settings', 'alarms', 'worldClocks', 'countdown']);
const TABS = new Set(['world', 'countdown', 'alarm', 'settings']);
const RENDERER_FILE = path.resolve(__dirname, '../dist/index.html');
const DEFAULT_BOUNDS = { width: 900, height: 790 };

let mainWindow;
let dockWindow;
let tray;
let isQuitting = false;
let dockVisualMode = 'dial';
let panelHeight = PANEL_HEIGHT;
let requestedWindow;
let returnDockMode = 'dial';
let pendingMainTab = 'world';
let dockDragState = null;
let dialPreview = null;
let dockEdge;
let idleTimer;
let folding = false;
function cancelIdle() {
  clearTimeout(idleTimer);
  if (folding) sendToWindow(dockWindow, 'dock-fold', false);
  folding = false;
}
let pressed = false;
let menuOpen = false;
let hovering = false;

function resetIdle() {
  cancelIdle();
  pressed = hovering = false;
}

function scheduleIdle() {
  cancelIdle();
  if (!dockWindow?.isVisible() || requestedWindow !== dockWindow || dialPreview || menuOpen ||
      dockDragState || pressed || hovering || isQuitting) return;
  const delay = idleDelay(dockVisualMode, store.get('settings'), dockEdge);
  if (!delay) return;
  idleTimer = setTimeout(() => {
    if (!dockWindow?.isVisible() || requestedWindow !== dockWindow || isQuitting) return;
    const b = dockWindow.getBounds();
    const { x, y } = screen.getCursorScreenPoint();
    const inside = dockVisualMode === 'dial'
      ? Math.hypot(x - b.x - b.width / 2, y - b.y - b.height / 2) <= b.width / 2
      : x >= b.x && y >= b.y && x < b.x + b.width && y < b.y + b.height;
    if (inside) return scheduleIdle();
    if (!idleDelay(dockVisualMode, store.get('settings'), dockEdge)) return;
    folding = true;
    sendToWindow(dockWindow, 'dock-fold', true);
    idleTimer = setTimeout(() => {
      folding = false;
      changeDockMode(dockVisualMode === 'panel' ? 'dial' : 'edge');
    }, dockVisualMode === 'panel' ? 150 : 190);
  }, delay);
}

function hideDock() {
  if (!tray || !dockWindow?.isVisible()) return;
  requestedWindow = undefined;
  dockWindow.hide();
  if (!store.get('settings').trayHintShown) {
    tray.displayBalloon({ title: 'WhenDeck', content: getMenuLabels().trayHint });
    store.patch('settings', { trayHintShown: true });
  }
}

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
    appName: 'WhenDeck',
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
  // A hidden transparent Electron window may still report a visible document.
  const reportVisibility = () => sendToWindow(win, 'window-visible', win.isVisible() && !win.isMinimized());
  win.on('show', reportVisibility);
  win.on('hide', reportVisibility);
  win.on('minimize', reportVisibility);
  win.on('restore', reportVisibility);
  win.webContents.on('did-finish-load', reportVisibility);
  if (!app.isPackaged && process.env.VITE_DEV_SERVER_URL) {
    const url = new URL(process.env.VITE_DEV_SERVER_URL);
    url.searchParams.set('window', kind);
    if (kind === 'main') url.searchParams.set('tab', pendingMainTab);
    return win.loadURL(url.toString());
  }
  return win.loadFile(RENDERER_FILE, { query: kind === 'main' ? { window: kind, tab: pendingMainTab } : { window: kind } });
}

function showWhenReady(win, previousWindow, afterShow) {
  requestedWindow = win;
  if (!win || win.isDestroyed()) return;
  const show = () => {
    if (win.isDestroyed() || requestedWindow !== win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    if (previousWindow && !previousWindow.isDestroyed()) previousWindow.hide();
    afterShow();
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
    title: `WhenDeck · v${app.getVersion()}`,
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

  win.on('hide', endDialPreview);
  win.on('minimize', endDialPreview);
  win.on('blur', endDialPreview);
  win.on('maximize', () => sendToWindow(win, 'window-maximized-change', true));
  win.on('unmaximize', () => sendToWindow(win, 'window-maximized-change', false));
  win.on('close', event => {
    if (isQuitting) return;
    event.preventDefault();
    enterDockMode('dial', true);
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
    ...getDockSize(null, 'dial', store.get('settings').dialSize),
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
    title: `WhenDeck Dock · v${app.getVersion()}`,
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
    hideDock();
  });
  win.on('blur', () => { resetIdle(); scheduleIdle(); });
  win.on('hide', () => { resetIdle(); dockDragState = null; });
  win.on('closed', () => {
    resetIdle();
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

function setDockVisualState(mode) {
  dockVisualMode = mode;
  sendToWindow(dockWindow, 'dock-state-change', {
    mode: dockVisualMode, edge: dockEdge,
    side: store.get('settings')?.dockSide || 'right',
  });
}

function setDockBoundsImmediately(mode = dockVisualMode, attach = false) {
  if (!dockWindow || dockWindow.isDestroyed()) return;
  const settings = store.get('settings');
  const display = getCurrentDisplayForDock(settings);
  const target = getDockBounds(
    display.workArea,
    settings?.dockSide || 'right',
    mode === 'edge' ? 'dial' : mode,
    null,
    settings?.dockPlacement || null,
    settings?.dialSize,
    panelHeight,
  );
  if (attach || !settings.dockPlacement) {
    const edge = nearestEdge(target, display.workArea);
    const area = display.workArea;
    if (edge === 'left') target.x = area.x;
    if (edge === 'right') target.x = area.x + area.width - target.width;
    if (edge === 'top') target.y = area.y;
    if (edge === 'bottom') target.y = area.y + area.height - target.height;
    if (attach && settings.dockPlacement) {
      const placement = createDockPlacement(target, area, display.id);
      if (JSON.stringify(placement) !== JSON.stringify(settings.dockPlacement)) {
        const saved = store.patch('settings', { dockPlacement: placement });
        if (saved.ok) broadcastStoreChanged('settings');
        else sendToWindow(dockWindow, 'dock-save-error');
      }
    }
  }
  dockEdge = nearestEdge(target, display.workArea, 2);
  dockWindow.setBounds(mode === 'edge' ? handleBounds(target, display.workArea, dockEdge) : target, false);
  if (process.platform === 'win32') {
    const region = mode === 'edge' ? handleRegion(dockEdge) : mode === 'dial' ? dialRegion(target.width) : [];
    dockWindow.setShape(region);
  }
}

function changeDockMode(mode) {
  if (mode === dockVisualMode || !dockWindow?.isVisible() || dialPreview || requestedWindow !== dockWindow) return;
  resetIdle();
  setDockBoundsImmediately(mode);
  setDockVisualState(mode);
  scheduleIdle();
}

function persistDockPlacement(bounds = dockWindow?.getBounds()) {
  if (!bounds || !dockWindow || dockWindow.isDestroyed()) return { ok: false, error: 'INVALID_DATA' };
  const display = screen.getDisplayMatching(bounds);
  const expectedSize = getDockSize(display.workArea, dockVisualMode, store.get('settings').dialSize, panelHeight);
  const normalized = {
    x: bounds.x,
    y: bounds.y,
    width: expectedSize.width,
    height: expectedSize.height,
  };
  const snapped = snapDockBounds(normalized, display.workArea);
  dockWindow.setBounds(snapped, false);
  dockEdge = nearestEdge(snapped, display.workArea, 2);
  setDockVisualState(dockVisualMode);
  scheduleIdle();
  const placement = createDockPlacement(snapped, display.workArea, display.id);
  const result = store.patch('settings', { dockPlacement: placement });
  if (result.ok) broadcastStoreChanged('settings');
  return result;
}

function beginDockDrag(event, offsetX, offsetY) {
  if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
  if (dockVisualMode === 'edge' || !dockWindow.isVisible()) return { ok: false, error: 'INVALID_DATA' };
  if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) return { ok: false, error: 'INVALID_DATA' };
  const cursor = screen.getCursorScreenPoint();
  cancelIdle();
  dockDragState = {
    startCursor: { x: cursor.x - offsetX, y: cursor.y - offsetY },
    startBounds: dockWindow.getBounds(),
  };
  return { ok: true };
}

function moveDockDrag(event) {
  if (!isTrustedSender(event) || !dockDragState || !dockWindow || dockWindow.isDestroyed()) return;
  if (BrowserWindow.fromWebContents(event.sender) !== dockWindow) return;
  const cursor = screen.getCursorScreenPoint();
  dockWindow.setBounds(getDockDragBounds(
    dockDragState.startBounds, dockDragState.startCursor, cursor,
    screen.getDisplayNearestPoint(cursor).workArea, dockVisualMode, store.get('settings').dialSize, panelHeight,
  ), false);
}

function endDockDrag(event, persist = true) {
  if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
  const activeDrag = dockDragState;
  if (!activeDrag) return { ok: true };
  if (persist) moveDockDrag(event);
  dockDragState = null;
  scheduleIdle();
  if (!persist) {
    const original = activeDrag.startBounds;
    const area = screen.getDisplayMatching(original).workArea;
    dockWindow.setBounds({ ...original, ...getDockSize(area, dockVisualMode, store.get('settings').dialSize, panelHeight) }, false);
    return { ok: true };
  }
  return persist ? persistDockPlacement() : { ok: true };
}

// Persist the settled surface, not every intermediate transition. Flush on quit.
let pendingMode;
let saveModeTimer;
function flushWindowMode() {
  clearTimeout(saveModeTimer);
  const mode = pendingMode;
  pendingMode = undefined;
  if (!mode) return;
  const settings = store.get('settings');
  if (settings?.startupMode !== 'last' || settings.lastWindowMode === mode) return;
  const result = store.patch('settings', { lastWindowMode: mode });
  if (!result.ok) console.error('Could not save startup window', result.error);
}

function persistLastWindowMode(mode) {
  clearTimeout(saveModeTimer);
  pendingMode = undefined;
  const settings = store.get('settings');
  if (settings?.startupMode !== 'last' || settings.lastWindowMode === mode) return;
  pendingMode = mode;
  saveModeTimer = setTimeout(flushWindowMode, 350);
}

// A size comparison reuses the real dial without switching the user's window mode.
function endDialPreview() {
  if (!dialPreview) return;
  clearTimeout(dialPreview.timer);
  dialPreview = null;
  if (!dockWindow || dockWindow.isDestroyed()) return;
  dockWindow.hide();
  dockWindow.setIgnoreMouseEvents(false);
}

function showDialPreview() {
  const dock = createDockWindow();
  clearTimeout(dialPreview?.timer);
  const preview = { timer: null };
  dialPreview = preview;
  dock.setIgnoreMouseEvents(true);
  setDockBoundsImmediately('dial');
  setDockVisualState('dial');
  const show = () => {
    if (dialPreview !== preview || dock.isDestroyed()) return;
    dock.showInactive();
    preview.timer = setTimeout(endDialPreview, 2400);
  };
  if (dock.webContents.isLoadingMainFrame()) dock.webContents.once('did-finish-load', show);
  else show();
}

function enterDockMode(mode = 'dial', attach = false) {
  endDialPreview();
  const dock = createDockWindow();
  resetIdle();
  setDockBoundsImmediately(mode, attach);
  setDockVisualState(mode);
  showWhenReady(dock, mainWindow, () => {
    persistLastWindowMode('dock');
    scheduleIdle();
  });
  return true;
}

function openMainWindow(tab) {
  endDialPreview();
  if (TABS.has(tab)) pendingMainTab = tab;
  if (dockWindow && !dockWindow.isDestroyed() && dockWindow.isVisible()) returnDockMode = dockVisualMode === 'panel' ? 'panel' : 'dial';
  const win = createMainWindow();
  showWhenReady(win, dockWindow, () => {
    if (TABS.has(tab)) sendToWindow(win, 'app-open-tab', tab);
    persistLastWindowMode('full');
  });
  return true;
}

function openSettings() {
  return openMainWindow('settings');
}

function getMenuLabels() {
  const isEnglish = store.get('settings')?.locale === 'en-US';
  return isEnglish
    ? {
        full: 'Open main window',
        dock: 'Show floating dial',
        settings: 'Settings',
        quit: 'Quit', pin: 'Pin panel', auto: 'Auto-hide at edge', hide: 'Hide floating dial',
        trayHint: 'Reminders stay active. Click the WhenDeck tray icon to reopen the window.',
        size: 'Dial size', sizes: ['Small', 'Standard', 'Large'], expand: 'Expand panel', collapse: 'Return to dial',
        tooltip: 'WhenDeck',
      }
    : {
        full: '打开主窗口',
        dock: '显示表盘',
        settings: '设置',
        quit: '退出 WhenDeck', pin: '固定面板', auto: '贴边后自动收起', hide: '隐藏浮动表盘',
        trayHint: '仍在后台提醒。点击系统托盘中的 WhenDeck 图标即可重新打开窗口。',
        size: '表盘大小', sizes: ['小', '标准', '大'], expand: '展开精简面板', collapse: '收起为表盘',
        tooltip: 'WhenDeck',
      };
}

function buildAppMenu() {
  const labels = getMenuLabels();
  return Menu.buildFromTemplate([
    { label: labels.full, click: () => openMainWindow() },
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
  tray.on('click', () => openMainWindow());
  tray.on('double-click', () => openMainWindow());
  return tray;
}

function handleSettingsChanged(before) {
  const after = store.get('settings');
  if (before.locale !== after.locale) refreshTrayMenu();
  if (before.alwaysOnTop !== after.alwaysOnTop || before.windowOpacity !== after.windowOpacity) applyMainWindowSettings(after);
  const moved = before.dockSide !== after.dockSide || JSON.stringify(before.dockPlacement) !== JSON.stringify(after.dockPlacement);
  const resize = moved || before.dialSize !== after.dialSize;
  if (dockWindow?.isVisible() && dockVisualMode === 'edge' && (moved || !after.autoHideDock)) {
    changeDockMode('dial');
  } else if (dockWindow?.isVisible() && resize) {
    setDockBoundsImmediately();
    setDockVisualState(dockVisualMode);
  }
  if (resize || before.autoHideDock !== after.autoHideDock || before.panelPinned !== after.panelPinned) scheduleIdle();
}

function patchSettings(patch) {
  const before = store.get('settings');
  const next = patch?.startupMode === 'last' && before.startupMode !== 'last'
    ? { ...patch, lastWindowMode: requestedWindow === dockWindow ? 'dock' : 'full' }
    : patch;
  const result = store.patch('settings', next);
  if (result.ok) {
    handleSettingsChanged(before);
    broadcastStoreChanged('settings');
  }
  return result;
}

function buildDockMenu() {
  const labels = getMenuLabels();
  const size = store.get('settings').dialSize;
  const sizes = ['small', 'standard', 'large'].map((value, i) => ({
    label: labels.sizes[i], type: 'radio', checked: value === size,
    click: () => {
      const result = patchSettings({ dialSize: value });
      if (!result.ok) sendToWindow(dockWindow, 'dock-save-error');
    },
  }));
  const settings = store.get('settings');
  const toggle = key => {
    if (!patchSettings({ [key]: !settings[key] }).ok) sendToWindow(dockWindow, 'dock-save-error');
  };
  return Menu.buildFromTemplate([
    { label: labels.full, click: () => openMainWindow() },
    { label: dockVisualMode === 'panel' ? labels.collapse : labels.expand,
      click: () => changeDockMode(dockVisualMode === 'panel' ? 'dial' : 'panel') },
    { type: 'separator' },
    { label: labels.pin, type: 'checkbox', checked: settings.panelPinned, click: () => toggle('panelPinned') },
    { label: labels.size, submenu: sizes },
    { label: labels.auto, type: 'checkbox', checked: settings.autoHideDock, click: () => toggle('autoHideDock') },
    { type: 'separator' },
    { label: labels.settings, click: () => openSettings() },
    { label: labels.hide, click: hideDock },
    { type: 'separator' },
    { label: labels.quit, click: () => app.quit() },
  ]);
}

function registerIpcHandlers() {
  const loginOptions = { path: process.execPath, args: [] };
  const loginSupported = process.platform === 'win32' && app.isPackaged && !process.env.PORTABLE_EXECUTABLE_FILE;
  const loginEnabled = () => app.getLoginItemSettings(loginOptions).openAtLogin;
  ipcMain.handle('app-get-login-startup', event =>
    getSenderWindow(event) === mainWindow && loginSupported ? loginEnabled() : null);
  ipcMain.handle('app-set-login-startup', (event, enabled) => {
    if (getSenderWindow(event) !== mainWindow || !loginSupported || typeof enabled !== 'boolean') return null;
    app.setLoginItemSettings({ ...loginOptions, openAtLogin: enabled });
    return loginEnabled();
  });
  ipcMain.handle('app-get-version', event => isTrustedSender(event) ? app.getVersion() : '0.0.0');
  ipcMain.handle('app-get-window-kind', event => getWindowKind(getSenderWindow(event)));
  ipcMain.handle('app-open-project-home', async event => {
    getSenderWindow(event);
    try {
      await shell.openExternal(PROJECT_HOME_URL);
      return { ok: true };
    } catch (error) {
      console.error('Failed to open project home', error);
      return { ok: false, error: 'WRITE_FAILED' };
    }
  });
  ipcMain.handle('app-open-feedback', async event => {
    getSenderWindow(event);
    try {
      await shell.openExternal(FEEDBACK_URL);
      return { ok: true };
    } catch (error) {
      console.error('Failed to open feedback page', error);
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
  ipcMain.on('window-close', event => getSenderWindow(event).close());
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
    return { ok: enterDockMode(returnDockMode) };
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
    if (win === dockWindow) {
      menuOpen = true;
      resetIdle();
      buildDockMenu().popup({ window: win, callback: () => { menuOpen = false; scheduleIdle(); } });
    } else buildAppMenu().popup({ window: win });
    return { ok: true };
  });

  ipcMain.on('dock-activity', (event, kind) => {
    if (!dockWindow?.isVisible() || event.sender !== dockWindow.webContents || !isTrustedSender(event)) return;
    if (kind === 'enter') hovering = true;
    else if (kind === 'leave') hovering = false;
    else if (kind === 'press') pressed = true;
    else if (kind === 'release') pressed = false;
    else if (kind !== 'keyboard') return;
    scheduleIdle();
  });
  ipcMain.on('dock-reveal', event => {
    if (dockVisualMode === 'edge' && !menuOpen && dockWindow && event.sender === dockWindow.webContents && isTrustedSender(event)) changeDockMode('dial');
  });
  ipcMain.handle('dock-pin', (event, value) => {
    if (getSenderWindow(event) !== dockWindow || typeof value !== 'boolean') return { ok: false, error: 'INVALID_DATA' };
    return patchSettings({ panelPinned: value });
  });
  ipcMain.handle('dock-choose-size', (event, size) => {
    if (getSenderWindow(event) !== mainWindow || !mainWindow.isVisible() || requestedWindow !== mainWindow) {
      return { ok: false, error: 'INVALID_DATA' };
    }
    const result = size === store.get('settings').dialSize ? { ok: true } : patchSettings({ dialSize: size });
    if (result.ok) showDialPreview();
    return result;
  });
  ipcMain.on('dock-end-size-preview', event => {
    if (getSenderWindow(event) === mainWindow) endDialPreview();
  });
  ipcMain.handle('dock-get-state', event => {
    getSenderWindow(event);
    return {
      mode: dockVisualMode, edge: dockEdge,
      side: store.get('settings')?.dockSide || 'right',
    };
  });
  ipcMain.handle('dock-expand', event => {
    if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
    changeDockMode('panel');
    return { ok: true };
  });
  ipcMain.handle('dock-collapse', event => {
    if (getSenderWindow(event) !== dockWindow) return { ok: false, error: 'INVALID_DATA' };
    changeDockMode('dial');
    return { ok: true };
  });
  ipcMain.on('dock-panel-height', (event, height) => {
    if (!isTrustedSender(event) || !dockWindow || event.sender !== dockWindow.webContents || dockVisualMode !== 'panel') return;
    if (!Number.isFinite(height) || height <= 0) return;
    const desired = Math.min(PANEL_HEIGHT, Math.ceil(height));
    if (desired === panelHeight) return;
    panelHeight = desired;
    if (dockWindow.isVisible() && !dockDragState) setDockBoundsImmediately('panel');
  });
  ipcMain.handle('dock-drag-start', beginDockDrag);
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
    const beforeSettings = key === 'settings' ? store.get('settings') : null;
    const result = store.set(key, value);
    if (result.ok) {
      if (key === 'alarms') scheduleNext();
      if (beforeSettings) handleSettingsChanged(beforeSettings);
      broadcastStoreChanged(key);
    }
    return result;
  });
  ipcMain.handle('store-patch', (event, key, value) => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    return key === 'settings' ? patchSettings(value) : { ok: false, error: 'INVALID_KEY' };
  });

  ipcMain.handle('alarms-get-next', event => {
    if (!isTrustedSender(event)) return null;
    const next = findNextAlarm(store.get('alarms') || [], new Date());
    return next ? { id: next.alarm.id, label: next.alarm.label, timeMs: next.timeMs } : null;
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

  ipcMain.handle('countdown-perform', (event, action, durationMs) => {
    if (!isTrustedSender(event)) return { ok: false, error: 'UNTRUSTED_SENDER' };
    const result = performCountdown(action, durationMs);
    if (result.ok) broadcastStoreChanged('countdown');
    return result;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => openMainWindow());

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

    const reposition = () => {
      if (dockWindow?.isVisible()) {
        resetIdle();
        setDockBoundsImmediately();
        setDockVisualState(dockVisualMode);
        scheduleIdle();
      }
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMaximized()) {
        const display = screen.getDisplayMatching(mainWindow.getBounds());
        mainWindow.setBounds(keepBoundsVisible(mainWindow.getBounds(), display.workArea));
      }
    };
    screen.on('display-metrics-changed', reposition);
    screen.on('display-removed', reposition);

    app.on('activate', () => openMainWindow());
  });
}

app.on('before-quit', () => {
  resetIdle();
  isQuitting = true;
  flushWindowMode();
});

app.on('window-all-closed', () => {
  // Keep the application alive for the system tray.
});
