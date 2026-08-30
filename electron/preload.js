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
    getVersion: () => ipcRenderer.invoke('app-get-version'),
    getWindowKind: () => ipcRenderer.invoke('app-get-window-kind'),
    onOpenTab: subscribe('app-open-tab'),
    contactDeveloper: () => ipcRenderer.invoke('app-contact-developer'),
    copyDeveloperEmail: () => ipcRenderer.invoke('app-copy-developer-email'),
  },
  menu: {
    showAppMenu: () => ipcRenderer.invoke('menu-show-app'),
  },
  window: {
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
    getState: () => ipcRenderer.invoke('dock-get-state'),
    expand: () => ipcRenderer.invoke('dock-expand'),
    collapse: () => ipcRenderer.invoke('dock-collapse'),
    setPinned: pinned => ipcRenderer.invoke('dock-set-pinned', Boolean(pinned)),
    beginDrag: () => ipcRenderer.invoke('dock-drag-start'),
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
    schedule: state => ipcRenderer.invoke('countdown-schedule', state),
    cancel: () => ipcRenderer.invoke('countdown-cancel'),
    onTriggered: subscribe('countdown-triggered', () => undefined),
  },
});
