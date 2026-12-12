import fs from 'fs';
import path from 'path';
import { app } from 'electron';

const storePath = path.join(app.getPath('userData'), 'times-data.json');
const CURRENT_SCHEMA_VERSION = 5;
const MAX_TEXT_LENGTH = 100;
const MAX_ITEMS = 500;
const MAX_COUNTDOWN_MS = 365 * 24 * 60 * 60 * 1000;
const COUNTDOWN_STATUSES = new Set(['idle', 'running', 'paused', 'completed']);

export const DEFAULT_DATA = Object.freeze({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  settings: Object.freeze({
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
  }),
  alarms: Object.freeze([]),
  worldClocks: Object.freeze([]),
  countdown: Object.freeze({ durationMs: 0, endAt: null, pausedRemainingMs: 0, status: 'idle' }),
});

let cachedData = null;
let writeBlockedByFutureSchema = false;
const clone = value => structuredClone(value);
const isPlainObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);

function getSchemaVersion(value) {
  return isPlainObject(value) && Number.isInteger(value.schemaVersion) && value.schemaVersion >= 0
    ? value.schemaVersion
    : 0;
}

function isValidTimezone(timezone) {
  if (typeof timezone !== 'string' || !timezone || timezone.length > MAX_TEXT_LENGTH) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

function isValidDockPlacement(value) {
  return value === null || (
    isPlainObject(value)
    && typeof value.displayId === 'string'
    && value.displayId.length <= 64
    && Number.isFinite(value.xRatio)
    && value.xRatio >= 0
    && value.xRatio <= 1
    && Number.isFinite(value.yRatio)
    && value.yRatio >= 0
    && value.yRatio <= 1
  );
}

const SETTING_VALIDATORS = Object.freeze({
  locale: value => ['zh-CN', 'en-US'].includes(value),
  hourCycle: value => ['h12', 'h23'].includes(value),
  theme: value => ['system', 'light', 'dark'].includes(value),
  alwaysOnTop: value => typeof value === 'boolean',
  notificationsEnabled: value => typeof value === 'boolean',
  sidebarCollapsed: value => typeof value === 'boolean',
  windowOpacity: value => Number.isFinite(value) && value >= 0.6 && value <= 1,
  dialClockId: value => value === null || (typeof value === 'string' && value.length > 0),
  autoHideDock: value => typeof value === 'boolean',
  panelPinned: value => typeof value === 'boolean',
  trayHintShown: value => typeof value === 'boolean',
  dialSize: value => ['small', 'standard', 'large'].includes(value),
  dockSide: value => ['left', 'right'].includes(value),
  dockPlacement: isValidDockPlacement,
  startupMode: value => ['full', 'last', 'dock'].includes(value),
  lastWindowMode: value => ['full', 'dock'].includes(value),
});

function validateSettings(value) {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(SETTING_VALIDATORS);
  if (Object.keys(value).length !== keys.length) return false;
  return keys.every(key => Object.hasOwn(value, key) && SETTING_VALIDATORS[key](value[key]));
}

function normalizeSettings(value) {
  const input = isPlainObject(value) ? value : {};
  const next = clone(DEFAULT_DATA.settings);
  for (const [key, validator] of Object.entries(SETTING_VALIDATORS)) {
    if (Object.hasOwn(input, key) && validator(input[key])) next[key] = clone(input[key]);
  }
  return next;
}

function validateAlarm(value) {
  return isPlainObject(value)
    && typeof value.id === 'string' && Boolean(value.id)
    && Number.isInteger(value.hour) && value.hour >= 0 && value.hour <= 23
    && Number.isInteger(value.minute) && value.minute >= 0 && value.minute <= 59
    && typeof value.enabled === 'boolean'
    && typeof value.label === 'string' && value.label.length <= MAX_TEXT_LENGTH
    && (value.lastTriggeredAt === undefined || (Number.isFinite(value.lastTriggeredAt) && value.lastTriggeredAt >= 0));
}

function validateWorldClock(value) {
  return isPlainObject(value)
    && typeof value.id === 'string' && Boolean(value.id)
    && typeof value.name === 'string' && Boolean(value.name.trim()) && value.name.length <= 50
    && isValidTimezone(value.timezone)
    && (value.note === undefined || (typeof value.note === 'string' && value.note.length <= MAX_TEXT_LENGTH));
}

function validateCountdown(value) {
  return isPlainObject(value)
    && Number.isInteger(value.durationMs) && value.durationMs >= 0 && value.durationMs <= MAX_COUNTDOWN_MS
    && COUNTDOWN_STATUSES.has(value.status)
    && (value.endAt === null || (Number.isFinite(value.endAt) && value.endAt >= 0))
    && Number.isInteger(value.pausedRemainingMs) && value.pausedRemainingMs >= 0 && value.pausedRemainingMs <= MAX_COUNTDOWN_MS
    && (value.status !== 'running' || Number.isFinite(value.endAt));
}

function uniqueValidItems(items, validator) {
  const result = [];
  const ids = new Set();
  for (const item of Array.isArray(items) ? items : []) {
    if (result.length >= MAX_ITEMS || !validator(item) || ids.has(item.id)) continue;
    ids.add(item.id);
    result.push(clone(item));
  }
  return result;
}

function migrateLegacyData(value) {
  let current = isPlainObject(value) ? clone(value) : {};
  let version = getSchemaVersion(current);

  while (version < CURRENT_SCHEMA_VERSION) {
    if (version === 0) {
      current.schemaVersion = 1;
    } else if (version === 1) {
      if (isPlainObject(current.settings)) delete current.settings.edgeDockEnabled;
      current.schemaVersion = 2;
    } else if (version === 2) {
      current.schemaVersion = 3;
    } else if (version === 3) {
      if (isPlainObject(current.settings)) {
        delete current.settings.launchAtLogin;
        delete current.settings.defaultAlarmSound;
      }
      current.schemaVersion = 4;
    } else if (version === 4) {
      const previousDial = Array.isArray(current.worldClocks) ? current.worldClocks.find(validateWorldClock) : null;
      current.settings = { ...current.settings, dialClockId: previousDial?.id ?? null };
      current.schemaVersion = 5;
    }
    version = current.schemaVersion;
  }
  return current;
}

function normalizeCurrentData(value) {
  const input = isPlainObject(value) ? value : {};
  const countdown = { ...clone(DEFAULT_DATA.countdown), ...(isPlainObject(input.countdown) ? input.countdown : {}) };
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: normalizeSettings(input.settings),
    alarms: uniqueValidItems(input.alarms, validateAlarm),
    worldClocks: uniqueValidItems(input.worldClocks, validateWorldClock),
    countdown: validateCountdown(countdown) ? countdown : clone(DEFAULT_DATA.countdown),
  };
}

function normalizeData(value) {
  const version = getSchemaVersion(value);
  const migrated = version > CURRENT_SCHEMA_VERSION ? value : migrateLegacyData(value);
  return normalizeCurrentData(migrated);
}

function backupCorruptStore() {
  if (!fs.existsSync(storePath)) return;
  const timestamp = new Date().toISOString().replaceAll(':', '-');
  const backupPath = `${storePath}.corrupt-${timestamp}`;
  try {
    fs.copyFileSync(storePath, backupPath);
  } catch (error) {
    console.error('Error backing up corrupt store', error);
  }
}

function cleanupTempFile(tempPath) {
  try {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  } catch (cleanupError) {
    console.error('Error cleaning store temp file', cleanupError);
  }
}

export function writeData(data) {
  if (writeBlockedByFutureSchema || getSchemaVersion(data) > CURRENT_SCHEMA_VERSION) {
    return { ok: false, error: 'UNSUPPORTED_SCHEMA' };
  }

  const tempPath = `${storePath}.tmp`;
  try {
    const nextData = normalizeData(data);
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    fs.writeFileSync(tempPath, JSON.stringify(nextData, null, 2), 'utf8');
    fs.renameSync(tempPath, storePath);
    cachedData = nextData;
    return { ok: true };
  } catch (error) {
    console.error('Error writing store', error);
    cleanupTempFile(tempPath);
    return { ok: false, error: 'WRITE_FAILED' };
  }
}

export function readData() {
  if (cachedData) return clone(cachedData);
  try {
    if (!fs.existsSync(storePath)) {
      writeBlockedByFutureSchema = false;
      const initialData = clone(DEFAULT_DATA);
      const result = writeData(initialData);
      cachedData = result.ok ? initialData : clone(DEFAULT_DATA);
      return clone(cachedData);
    }

    const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    const diskSchemaVersion = getSchemaVersion(parsed);
    writeBlockedByFutureSchema = diskSchemaVersion > CURRENT_SCHEMA_VERSION;
    const normalized = normalizeData(parsed);
    cachedData = normalized;

    if (!writeBlockedByFutureSchema && JSON.stringify(parsed) !== JSON.stringify(normalized)) {
      const result = writeData(normalized);
      if (!result.ok) cachedData = normalized;
    }
  } catch (error) {
    console.error('Error reading store', error);
    writeBlockedByFutureSchema = false;
    backupCorruptStore();
    const defaults = clone(DEFAULT_DATA);
    const result = writeData(defaults);
    cachedData = result.ok ? defaults : clone(DEFAULT_DATA);
  }
  return clone(cachedData);
}

export function get(key) {
  return clone((cachedData || readData())[key]);
}

function validate(key, value) {
  if (key === 'settings') return validateSettings(value);
  if (key === 'alarms') {
    if (!Array.isArray(value) || value.length > MAX_ITEMS) return false;
    const ids = new Set();
    return value.every(alarm => validateAlarm(alarm) && !ids.has(alarm.id) && Boolean(ids.add(alarm.id)));
  }
  if (key === 'worldClocks') {
    if (!Array.isArray(value) || value.length > MAX_ITEMS) return false;
    const ids = new Set();
    return value.every(clock => validateWorldClock(clock) && !ids.has(clock.id) && Boolean(ids.add(clock.id)));
  }
  if (key === 'countdown') return validateCountdown(value);
  return false;
}

export function set(key, value) {
  if (!validate(key, value)) return { ok: false, error: 'INVALID_DATA' };
  const current = readData();
  if (writeBlockedByFutureSchema) return { ok: false, error: 'UNSUPPORTED_SCHEMA' };
  return writeData({ ...current, [key]: clone(value) });
}

export function patch(key, partialValue) {
  if (key !== 'settings' || !isPlainObject(partialValue)) return { ok: false, error: 'INVALID_DATA' };
  const current = readData();
  if (writeBlockedByFutureSchema) return { ok: false, error: 'UNSUPPORTED_SCHEMA' };
  return set('settings', { ...current.settings, ...partialValue });
}

export function reorderWorldClocks(activeId, beforeId) {
  if (typeof activeId !== 'string' || !activeId) return { ok: false, error: 'INVALID_DATA' };
  if (beforeId !== null && (typeof beforeId !== 'string' || !beforeId)) {
    return { ok: false, error: 'INVALID_DATA' };
  }

  const current = readData();
  if (writeBlockedByFutureSchema) return { ok: false, error: 'UNSUPPORTED_SCHEMA' };
  const activeIndex = current.worldClocks.findIndex(clock => clock.id === activeId);
  if (activeIndex < 0) return { ok: false, error: 'INVALID_DATA' };
  if (beforeId !== null && !current.worldClocks.some(clock => clock.id === beforeId)) {
    return { ok: false, error: 'INVALID_DATA' };
  }

  const nextClocks = current.worldClocks.filter(clock => clock.id !== activeId);
  const activeClock = current.worldClocks[activeIndex];
  if (beforeId === null) {
    nextClocks.push(activeClock);
  } else if (beforeId === activeId) {
    return { ok: true };
  } else {
    const targetIndex = nextClocks.findIndex(clock => clock.id === beforeId);
    nextClocks.splice(targetIndex, 0, activeClock);
  }

  return writeData({ ...current, worldClocks: nextClocks });
}

export default { get, set, patch, reorderWorldClocks, readData, writeData };
