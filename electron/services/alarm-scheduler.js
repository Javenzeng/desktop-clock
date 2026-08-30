import { Notification, powerMonitor } from 'electron';
import store from './store.js';
import { findNextAlarm } from './alarm-occurrence.js';
import { getNotificationStrings } from './i18n.js';

const MAX_TIMEOUT_MS = 2_147_483_647;
const GRACE_PERIOD_MS = 5 * 60 * 1000;
let currentTimeout = null;
let suspendedAt = null;
let listenersRegistered = false;
let handlers = { onNotificationClick: () => {}, onTriggered: () => {} };

export function startScheduler(nextHandlers = {}) {
  handlers = { ...handlers, ...nextHandlers };
  scheduleNext();
  if (listenersRegistered) return;
  listenersRegistered = true;
  powerMonitor.on('suspend', () => { suspendedAt = Date.now(); });
  powerMonitor.on('resume', () => {
    recoverMissedAlarms(suspendedAt, Date.now());
    suspendedAt = null;
    scheduleNext();
  });
}

export function stopScheduler() {
  if (currentTimeout) clearTimeout(currentTimeout);
  currentTimeout = null;
}

function persistTriggered(alarms, triggeredIds, timestamp) {
  const updated = alarms.map(alarm => triggeredIds.has(alarm.id)
    ? { ...alarm, lastTriggeredAt: timestamp }
    : alarm);
  return store.set('alarms', updated);
}

function latestOccurrenceBetween(alarm, fromMs, toMs) {
  const candidate = new Date(toMs);
  candidate.setHours(alarm.hour, alarm.minute, 0, 0);
  if (candidate.getTime() > toMs) candidate.setDate(candidate.getDate() - 1);
  const occurrence = candidate.getTime();
  return occurrence > fromMs && occurrence <= toMs ? occurrence : null;
}

function recoverMissedAlarms(fromMs, toMs) {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return;
  const alarms = store.get('alarms') || [];
  const triggered = alarms.filter(alarm => {
    if (!alarm.enabled) return false;
    const occurrence = latestOccurrenceBetween(alarm, fromMs, toMs);
    return occurrence !== null && (!alarm.lastTriggeredAt || alarm.lastTriggeredAt < occurrence);
  });
  if (!triggered.length) return;

  const timestamp = Date.now();
  const result = persistTriggered(alarms, new Set(triggered.map(alarm => alarm.id)), timestamp);
  if (!result.ok) return;
  triggered.forEach(triggerAlarm);
}

function getDueAlarms(alarms, nowMs) {
  return alarms.filter(alarm => {
    if (!alarm.enabled) return false;
    const occurrence = new Date(nowMs);
    occurrence.setHours(alarm.hour, alarm.minute, 0, 0);
    const occurrenceMs = occurrence.getTime();
    return occurrenceMs <= nowMs
      && nowMs - occurrenceMs <= GRACE_PERIOD_MS
      && (!alarm.lastTriggeredAt || alarm.lastTriggeredAt < occurrenceMs);
  });
}

export function scheduleNext() {
  stopScheduler();
  const next = findNextAlarm(store.get('alarms') || [], new Date());
  if (!next) return;

  const delay = next.timeMs - Date.now();
  if (delay > MAX_TIMEOUT_MS) {
    currentTimeout = setTimeout(scheduleNext, MAX_TIMEOUT_MS);
    return;
  }

  currentTimeout = setTimeout(() => {
    currentTimeout = null;
    const currentAlarms = store.get('alarms') || [];
    const triggered = getDueAlarms(currentAlarms, Date.now());
    if (triggered.length) {
      const timestamp = Date.now();
      const result = persistTriggered(currentAlarms, new Set(triggered.map(alarm => alarm.id)), timestamp);
      if (result.ok) triggered.forEach(triggerAlarm);
    }
    scheduleNext();
  }, Math.max(1, delay));
}

function triggerAlarm(alarm) {
  const settings = store.get('settings') || {};
  const strings = getNotificationStrings(settings.locale);
  if (settings.notificationsEnabled && Notification.isSupported()) {
    const notification = new Notification({
      title: strings.alarmTitle,
      body: alarm.label || `${String(alarm.hour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}`,
      urgency: 'critical',
    });
    notification.on('click', () => handlers.onNotificationClick('alarm'));
    notification.show();
  }
  handlers.onTriggered(alarm);
}
