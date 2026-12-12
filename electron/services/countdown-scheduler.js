import { Notification, powerMonitor } from 'electron';
import store from './store.js';
import { getNotificationStrings } from './i18n.js';

const MAX_TIMEOUT_MS = 2_147_483_647;
let currentTimeout = null;
let listenerRegistered = false;
let handlers = { onNotificationClick: () => {}, onTriggered: () => {} };

export function initCountdownScheduler(nextHandlers = {}) {
  handlers = { ...handlers, ...nextHandlers };
  restoreCountdown();
  if (listenerRegistered) return;
  listenerRegistered = true;
  powerMonitor.on('resume', restoreCountdown);
}

function restoreCountdown() {
  cancel();
  const state = store.get('countdown');
  if (state?.status !== 'running' || !Number.isFinite(state.endAt)) return;
  const remaining = state.endAt - Date.now();
  if (remaining <= 0) triggerCountdownComplete();
  else scheduleTimer(remaining);
}

function scheduleTimer(delay) {
  cancel();
  const safeDelay = Math.min(Math.max(1, delay), MAX_TIMEOUT_MS);
  currentTimeout = setTimeout(() => {
    currentTimeout = null;
    const state = store.get('countdown');
    if (state?.status !== 'running' || !Number.isFinite(state.endAt)) return;
    const remaining = state.endAt - Date.now();
    if (remaining <= 0) triggerCountdownComplete();
    else scheduleTimer(remaining);
  }, safeDelay);
}

export function performCountdown(action, durationMs) {
  const current = store.get('countdown');
  const invalid = { ok: false, error: 'INVALID_DATA' };
  if (!current) return { ok: false, error: 'READ_FAILED' };

  const now = Date.now();
  const duration = current.durationMs || 25 * 60_000;
  let next = { durationMs: duration, endAt: null, pausedRemainingMs: 0, status: 'idle' };
  switch (action) {
    case 'configure':
      if (!['idle', 'completed'].includes(current.status)
        || !Number.isSafeInteger(durationMs) || durationMs < 1000) return invalid;
      next.durationMs = durationMs;
      break;
    case 'start':
      if (!['idle', 'completed'].includes(current.status)) return invalid;
      next = { ...next, status: 'running', endAt: now + duration };
      break;
    case 'pause':
      if (current.status !== 'running') return invalid;
      if (current.endAt <= now) return triggerCountdownComplete();
      next = { ...next, status: 'paused', pausedRemainingMs: current.endAt - now };
      break;
    case 'resume':
      if (current.status !== 'paused') return invalid;
      next = { ...next, status: 'running', endAt: now + current.pausedRemainingMs };
      break;
    case 'reset':
      break;
    default:
      return invalid;
  }

  const result = store.set('countdown', next);
  if (result.ok) {
    if (next.endAt !== null) scheduleTimer(next.endAt - Date.now());
    else cancel();
  }
  return result;
}

function cancel() {
  if (currentTimeout) clearTimeout(currentTimeout);
  currentTimeout = null;
}

function triggerCountdownComplete() {
  cancel();
  const state = store.get('countdown');
  if (state?.status !== 'running') return { ok: false, error: 'INVALID_DATA' };
  const result = store.set('countdown', { ...state, endAt: null, pausedRemainingMs: 0, status: 'completed' });
  if (!result.ok) return result;

  handlers.onTriggered();

  const settings = store.get('settings') || {};
  const strings = getNotificationStrings(settings.locale);
  if (settings.notificationsEnabled && Notification.isSupported()) {
    const notification = new Notification({
      title: strings.countdownTitle,
      body: strings.countdownBody,
      urgency: 'critical',
    });
    notification.on('click', () => handlers.onNotificationClick('countdown'));
    notification.show();
  }
  return result;
}
