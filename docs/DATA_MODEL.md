# Data Model — schema 4

Storage: Electron `userData/times-data.json`.

```ts
interface AppData {
  schemaVersion: 4;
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
  lastWindowMode: 'full' | 'dock';
  reduceMotion: boolean;
}
```

Schema 4 removes the unused `launchAtLogin` and `defaultAlarmSound` fields. Schema 1's `edgeDockEnabled` remains migration-only history and is never written back.

## Migration policy

- Missing/invalid legacy schema enters at schema 0, then migrates stepwise through 1→2→3→4.
- 1 → 2 removes `edgeDockEnabled`.
- 2 → 3 preserves the existing two-window/dock-placement model.
- 3 → 4 removes `launchAtLogin` and `defaultAlarmSound`.
- A file with `schemaVersion > 4` is projected for safe reading but is never rewritten; mutations return `UNSUPPORTED_SCHEMA`.
- Corrupt JSON is backed up before defaults are restored.
- Live store replacement is temp-file + atomic rename only. If rename fails, the previous live file remains authoritative.
