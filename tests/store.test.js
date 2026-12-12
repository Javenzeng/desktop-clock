import { beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';

vi.mock('electron', () => ({
  app: { getPath: vi.fn(() => '/mock/user/data') },
}));

const validSettings = (overrides = {}) => ({
  locale: 'zh-CN',
  hourCycle: 'h23',
  theme: 'system',
  alwaysOnTop: true,
  notificationsEnabled: true,
  sidebarCollapsed: false,
  windowOpacity: 1,
  dialSize: 'standard',
  dialClockId: null,
  trayHintShown: false,
  autoHideDock: true,
  panelPinned: false,
  dockSide: 'right',
  dockPlacement: null,
  startupMode: 'full',
  lastWindowMode: 'full',
  ...overrides,
});

function mockSuccessfulFileSystem({ exists = false, content = '' } = {}) {
  vi.spyOn(fs, 'existsSync').mockReturnValue(exists);
  vi.spyOn(fs, 'readFileSync').mockReturnValue(content);
  vi.spyOn(fs, 'mkdirSync').mockImplementation(() => undefined);
  vi.spyOn(fs, 'writeFileSync').mockImplementation(() => undefined);
  vi.spyOn(fs, 'renameSync').mockImplementation(() => undefined);
  vi.spyOn(fs, 'copyFileSync').mockImplementation(() => undefined);
  vi.spyOn(fs, 'unlinkSync').mockImplementation(() => undefined);
}

describe('Store Service', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('initializes with schema 5 defaults if no file exists', async () => {
    mockSuccessfulFileSystem();
    const { readData } = await import('../electron/services/store.js');
    const data = readData();
    expect(data.schemaVersion).toBe(5);
    expect(data.settings.theme).toBe('system');
    expect(data.settings).not.toHaveProperty('launchAtLogin');
    expect(data.settings).not.toHaveProperty('defaultAlarmSound');
  });

  it('migrates schema 1 through schema 5 and removes obsolete fields', async () => {
    mockSuccessfulFileSystem({
      exists: true,
      content: JSON.stringify({
        schemaVersion: 1,
        settings: {
          ...validSettings({ locale: 'en-US' }),
          edgeDockEnabled: true,
          launchAtLogin: true,
          defaultAlarmSound: 'legacy',
        },
      }),
    });
    const { readData } = await import('../electron/services/store.js');
    const data = readData();
    expect(data.schemaVersion).toBe(5);
    expect(data.settings.locale).toBe('en-US');
    expect(data.settings).not.toHaveProperty('edgeDockEnabled');
    expect(data.settings).not.toHaveProperty('launchAtLogin');
    expect(data.settings).not.toHaveProperty('defaultAlarmSound');
  });

  it('preserves the legacy dial city across upgrade and reordering', async () => {
    const london = { id: 'l', name: 'London', timezone: 'Europe/London' };
    const tokyo = { id: 't', name: 'Tokyo', timezone: 'Asia/Tokyo' };
    mockSuccessfulFileSystem({ exists: true, content: JSON.stringify({ schemaVersion: 4, worldClocks: [london, tokyo] }) });
    const store = await import('../electron/services/store.js');
    expect(store.get('settings').dialClockId).toBe('l');
    expect(store.reorderWorldClocks('t', 'l').ok).toBe(true);
    expect(store.get('settings').dialClockId).toBe('l');
    expect(store.patch('settings', { dialClockId: null }).ok).toBe(true);
    expect(store.get('settings').dialClockId).toBeNull();
  });

  it('repairs one invalid persisted setting without resetting unrelated valid settings', async () => {
    mockSuccessfulFileSystem({
      exists: true,
      content: JSON.stringify({
        schemaVersion: 4,
        settings: validSettings({ locale: 'en-US', windowOpacity: 9, reduceMotion: true }),
      }),
    });
    const { readData } = await import('../electron/services/store.js');
    const data = readData();
    expect(data.settings.locale).toBe('en-US');
    expect(data.settings.windowOpacity).toBe(1);
    expect(data.settings).not.toHaveProperty('reduceMotion');
  });

  it('projects a future schema for safe reads but never rewrites it', async () => {
    mockSuccessfulFileSystem({
      exists: true,
      content: JSON.stringify({
        schemaVersion: 99,
        settings: validSettings({ locale: 'en-US' }),
        futureOnlyField: { mustSurvive: true },
      }),
    });
    const { readData, patch } = await import('../electron/services/store.js');
    expect(readData().settings.locale).toBe('en-US');
    expect(fs.renameSync).not.toHaveBeenCalled();
    expect(patch('settings', { theme: 'dark' })).toEqual({ ok: false, error: 'UNSUPPORTED_SCHEMA' });
    expect(fs.writeFileSync).not.toHaveBeenCalled();
  });

  it('does not replace the live store with a non-atomic copy when rename fails', async () => {
    mockSuccessfulFileSystem();
    const store = await import('../electron/services/store.js');
    store.readData();
    vi.mocked(fs.renameSync).mockImplementation(() => { throw new Error('rename failed'); });

    const result = store.set('settings', validSettings({ locale: 'en-US' }));
    expect(result).toEqual({ ok: false, error: 'WRITE_FAILED' });
    expect(fs.copyFileSync).not.toHaveBeenCalled();
    expect(store.get('settings').locale).toBe('zh-CN');
  });

  it('rejects malformed data and validates dock placement', async () => {
    mockSuccessfulFileSystem();
    const { set } = await import('../electron/services/store.js');
    expect(set('countdown', {
      durationMs: Number.NaN,
      endAt: null,
      pausedRemainingMs: 0,
      status: 'idle',
    })).toEqual({ ok: false, error: 'INVALID_DATA' });
    expect(set('settings', validSettings({ dockPlacement: { displayId: '42', xRatio: 0.25, yRatio: 0.75 } })).ok).toBe(true);
    expect(set('settings', validSettings({ dockPlacement: { displayId: '42', xRatio: -0.1, yRatio: 0.75 } }))).toEqual({ ok: false, error: 'INVALID_DATA' });
  });

  it('filters invalid persisted alarms instead of crashing schedulers', async () => {
    mockSuccessfulFileSystem({
      exists: true,
      content: JSON.stringify({
        schemaVersion: 4,
        settings: validSettings(),
        alarms: [
          { id: 'valid', hour: 7, minute: 30, label: '', enabled: true },
          { id: 'bad', hour: 99, minute: 0, label: '', enabled: true },
        ],
      }),
    });
    const { readData } = await import('../electron/services/store.js');
    expect(readData().alarms).toEqual([{ id: 'valid', hour: 7, minute: 30, label: '', enabled: true }]);
  });

  it('reorders world clocks and preserves the previous cache if persistence fails', async () => {
    mockSuccessfulFileSystem();
    const store = await import('../electron/services/store.js');
    const clocks = [
      { id: 'a', name: 'A', timezone: 'UTC' },
      { id: 'b', name: 'B', timezone: 'Europe/London' },
    ];
    expect(store.set('worldClocks', clocks)).toEqual({ ok: true });
    expect(store.reorderWorldClocks('b', 'a')).toEqual({ ok: true });
    expect(store.get('worldClocks').map(clock => clock.id)).toEqual(['b', 'a']);

    vi.mocked(fs.renameSync).mockImplementation(() => { throw new Error('disk full'); });
    expect(store.reorderWorldClocks('a', 'b')).toEqual({ ok: false, error: 'WRITE_FAILED' });
    expect(store.get('worldClocks').map(clock => clock.id)).toEqual(['b', 'a']);
  });
});
