export interface StoreResult {
  ok: boolean;
  error?: 'INVALID_KEY' | 'INVALID_DATA' | 'READ_FAILED' | 'WRITE_FAILED' | 'UNTRUSTED_SENDER' | 'UNSUPPORTED_SCHEMA';
}

export type AppTab = 'world' | 'countdown' | 'alarm' | 'settings';
export type WindowKind = 'main' | 'dock';
export type DockVisualMode = 'dial' | 'panel' | 'edge';

export interface DockPlacement {
  displayId: string;
  xRatio: number;
  yRatio: number;
}

export interface AppSettings {
  locale: 'zh-CN' | 'en-US';
  hourCycle: 'h12' | 'h23';
  theme: 'system' | 'light' | 'dark';
  alwaysOnTop: boolean;
  notificationsEnabled: boolean;
  sidebarCollapsed: boolean;
  windowOpacity: number;
  dialClockId: string | null;
  autoHideDock: boolean;
  panelPinned: boolean;
  trayHintShown: boolean;
  dialSize: 'small' | 'standard' | 'large';
  dockSide: 'left' | 'right';
  dockPlacement: DockPlacement | null;
  startupMode: 'full' | 'last' | 'dock';
  lastWindowMode: 'full' | 'dock';
}

export interface NextAlarmData {
  label: string;
  id: string;
  timeMs: number;
}

export interface AlarmData {
  id: string;
  hour: number;
  minute: number;
  label: string;
  enabled: boolean;
  lastTriggeredAt?: number;
}

export interface WorldClockData {
  id: string;
  name: string;
  timezone: string;
  note?: string;
}

export interface WorldClockReorderIntent {
  activeId: string;
  beforeId: string | null;
}

export type CountdownAction = 'configure' | 'start' | 'pause' | 'resume' | 'reset';

export interface CountdownData {
  durationMs: number;
  endAt: number | null;
  pausedRemainingMs: number;
  status: 'idle' | 'running' | 'paused' | 'completed';
}

export interface StoreDataMap {
  settings: AppSettings;
  alarms: AlarmData[];
  worldClocks: WorldClockData[];
  countdown: CountdownData;
}

export type StoreKey = keyof StoreDataMap;

export interface DockState {
  mode: DockVisualMode;
  edge?: 'left' | 'right' | 'top' | 'bottom';
  side: AppSettings['dockSide'];
}

export interface ElectronDesktop {
  app: {
    getLoginStartup: () => Promise<boolean | null>;
    setLoginStartup: (enabled: boolean) => Promise<boolean | null>;
    getVersion: () => Promise<string>;
    getWindowKind: () => Promise<WindowKind>;
    onOpenTab: (callback: (tab: AppTab) => void) => () => void;
    openProjectHome: () => Promise<StoreResult>;
    openFeedback: () => Promise<StoreResult>;
  };
  menu: {
    showAppMenu: () => Promise<StoreResult>;
  };
  window: {
    onVisible: (callback: (visible: boolean) => void) => () => void;
    minimize: () => void;
    toggleMaximize: () => void;
    isMaximized: () => Promise<boolean>;
    onMaximizedChange: (callback: (maximized: boolean) => void) => () => void;
    close: () => void;
    setAlwaysOnTop: (flag: boolean) => void;
    setTheme: (theme: 'light' | 'dark') => void;
    isAlwaysOnTop: () => Promise<boolean>;
    setOpacity: (value: number) => Promise<StoreResult>;
    enterDock: () => Promise<StoreResult>;
    openFull: (tab?: AppTab) => Promise<StoreResult>;
    openSettings: () => Promise<StoreResult>;
  };
  dock: {
    onFold: (callback: (folding: boolean) => void) => () => void;
    activity: (kind: 'enter' | 'leave' | 'keyboard' | 'press' | 'release') => void;
    reveal: () => void;
    setPinned: (value: boolean) => Promise<StoreResult>;
    chooseSize: (size: AppSettings['dialSize']) => Promise<StoreResult>;
    endSizePreview: () => void;
    getState: () => Promise<DockState>;
    setPanelHeight: (height: number) => void;
    expand: () => Promise<StoreResult>;
    collapse: () => Promise<StoreResult>;
    beginDrag: (offsetX: number, offsetY: number) => Promise<StoreResult>;
    onSaveError: (callback: () => void) => () => void;
    moveDrag: () => void;
    endDrag: () => Promise<StoreResult>;
    cancelDrag: () => Promise<StoreResult>;
    onStateChange: (callback: (state: DockState) => void) => () => void;
  };
  store: {
    get: <K extends StoreKey>(key: K) => Promise<StoreDataMap[K] | null>;
    set: <K extends StoreKey>(key: K, value: StoreDataMap[K]) => Promise<StoreResult>;
    patch: (key: 'settings', value: Partial<AppSettings>) => Promise<StoreResult>;
    onChanged: (callback: (key: StoreKey) => void) => () => void;
  };
  worldClocks: {
    reorder: (intent: WorldClockReorderIntent) => Promise<StoreResult>;
  };
  alarms: {
    getNext: () => Promise<NextAlarmData | null>;
    onTriggered: (callback: (alarm: AlarmData) => void) => () => void;
  };
  countdown: {
    perform: (action: CountdownAction, durationMs?: number) => Promise<StoreResult>;
    onTriggered: (callback: () => void) => () => void;
  };
}

declare global {
  interface Window {
    desktop: ElectronDesktop;
  }
}
