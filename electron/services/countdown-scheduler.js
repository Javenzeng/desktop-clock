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

export function schedule(state) {
  const result = store.set('countdown', state);
  if (!result.ok) return result;

  cancel();
  if (state.status !== 'running' || !Number.isFinite(state.endAt)) return { ok: true };
  const delay = state.endAt - Date.now();
  if (delay <= 0) triggerCountdownComplete();
  else scheduleTimer(delay);
  return { ok: true };
}

export function cancel() {
  if (currentTimeout) clearTimeout(currentTimeout);
  currentTimeout = null;
}

function triggerCountdownComplete() {
  cancel();
  const state = store.get('countdown');
  if (state?.status !== 'running') return;
  const result = store.set('countdown', { ...state, endAt: null, pausedRemainingMs: 0, status: 'completed' });
  if (!result.ok) return;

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
}
