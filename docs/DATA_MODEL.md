# Data Model — schema 5

Storage: Electron `userData/times-data.json`.

```ts
interface AppData {
  schemaVersion: 5;
  settings: Settings;
  alarms: Alarm[];
  worldClocks: WorldClock[];
  countdown: CountdownState;
}
```

## Settings

```ts
interface Settings {
  locale: 'zh-CN' | 'en-US';
  hourCycle: 'h12' | 'h23';
  theme: 'system' | 'light' | 'dark';
  alwaysOnTop: boolean;
  notificationsEnabled: boolean;
  sidebarCollapsed: boolean;
  windowOpacity: number;
  dockSide: 'left' | 'right';
  dockPlacement: { displayId: string; xRatio: number; yRatio: number } | null;
  startupMode: 'full' | 'last' | 'dock';
  panelPinned: boolean; // default false
  autoHideDock: boolean; // default true
  lastWindowMode: 'full' | 'dock';
  dialSize: 'small' | 'standard' | 'large';
  dialClockId: string | null;
  trayHintShown: boolean;
}
```

Schema 4 removes the unused `launchAtLogin` and `defaultAlarmSound` fields. Schema 1's `edgeDockEnabled` remains migration-only history and is never written back.

## Migration policy

- Missing/invalid legacy schema enters at schema 0, then migrates stepwise through 1→2→3→4→5.
- 1 → 2 removes `edgeDockEnabled`.
- 2 → 3 preserves the existing two-window/dock-placement model.
- 3 → 4 removes `launchAtLogin` and `defaultAlarmSound`.
- 4 → 5 preserves the previously displayed first valid city as a stable ID. New profiles use local time. The dial resolves a missing preferred ID to local time, so undoing a city deletion restores its display unless the user selects another city.
- A file with `schemaVersion > 5` is projected for safe reading but is never rewritten; mutations return `UNSUPPORTED_SCHEMA`.
- Corrupt JSON is backed up before defaults are restored.
- Live store replacement is temp-file + atomic rename only. If rename fails, the previous live file remains authoritative.
