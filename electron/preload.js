const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, mapper = value => value) {
  return callback => {
    const handler = (_event, value) => callback(mapper(value));
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  };
}

contextBridge.exposeInMainWorld('desktop', {
  app: {
    getLoginStartup: () => ipcRenderer.invoke('app-get-login-startup'),
    setLoginStartup: enabled => ipcRenderer.invoke('app-set-login-startup', enabled),
    getVersion: () => ipcRenderer.invoke('app-get-version'),
    getWindowKind: () => ipcRenderer.invoke('app-get-window-kind'),
    onOpenTab: subscribe('app-open-tab'),
    openProjectHome: () => ipcRenderer.invoke('app-open-project-home'),
    openFeedback: () => ipcRenderer.invoke('app-open-feedback'),
  },
  menu: {
    showAppMenu: () => ipcRenderer.invoke('menu-show-app'),
  },
  window: {
    onVisible: subscribe('window-visible', Boolean),
    minimize: () => ipcRenderer.send('window-minimize'),
    toggleMaximize: () => ipcRenderer.send('window-toggle-maximize'),
    isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
    onMaximizedChange: subscribe('window-maximized-change', Boolean),
    close: () => ipcRenderer.send('window-close'),
    setAlwaysOnTop: flag => ipcRenderer.send('window-set-always-on-top', Boolean(flag)),
    setTheme: theme => ipcRenderer.send('window-set-theme', theme),
    isAlwaysOnTop: () => ipcRenderer.invoke('window-is-always-on-top'),
    setOpacity: value => ipcRenderer.invoke('window-set-opacity', value),
    enterDock: () => ipcRenderer.invoke('window-enter-dock'),
    openFull: tab => ipcRenderer.invoke('window-open-full', tab),
    openSettings: () => ipcRenderer.invoke('window-open-settings'),
  },
  dock: {
    onFold: subscribe('dock-fold', Boolean),
    activity: kind => ipcRenderer.send('dock-activity', kind),
    reveal: () => ipcRenderer.send('dock-reveal'),
    setPinned: value => ipcRenderer.invoke('dock-pin', value),
    chooseSize: size => ipcRenderer.invoke('dock-choose-size', size),
    endSizePreview: () => ipcRenderer.send('dock-end-size-preview'),
    getState: () => ipcRenderer.invoke('dock-get-state'),
    setPanelHeight: height => ipcRenderer.send('dock-panel-height', height),
    expand: () => ipcRenderer.invoke('dock-expand'),
    collapse: () => ipcRenderer.invoke('dock-collapse'),
    beginDrag: (offsetX, offsetY) => ipcRenderer.invoke('dock-drag-start', offsetX, offsetY),
    onSaveError: subscribe('dock-save-error', () => undefined),
    moveDrag: () => ipcRenderer.send('dock-drag-move'),
    endDrag: () => ipcRenderer.invoke('dock-drag-end'),
    cancelDrag: () => ipcRenderer.invoke('dock-drag-cancel'),
    onStateChange: subscribe('dock-state-change'),
  },
  store: {
    get: key => ipcRenderer.invoke('store-get', key),
    set: (key, value) => ipcRenderer.invoke('store-set', key, value),
    patch: (key, value) => ipcRenderer.invoke('store-patch', key, value),
    onChanged: subscribe('store-changed'),
  },
  worldClocks: {
    reorder: payload => ipcRenderer.invoke('world-clocks-reorder', payload),
  },
  alarms: {
    getNext: () => ipcRenderer.invoke('alarms-get-next'),
    onTriggered: subscribe('alarm-triggered'),
  },
  countdown: {
    perform: (action, durationMs) => ipcRenderer.invoke('countdown-perform', action, durationMs),
    onTriggered: subscribe('countdown-triggered', () => undefined),
  },
});
