import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import store from '../electron/services/store.js';
import { initCountdownScheduler, performCountdown } from '../electron/services/countdown-scheduler.js';

vi.mock('electron', () => ({ powerMonitor: { on: vi.fn() }, Notification: { isSupported: () => false } }));
vi.mock('../electron/services/store.js', () => ({ default: { get: vi.fn(), set: vi.fn() } }));

describe('one countdown controlled by the panel and main window', () => {
  let current;
  const complete = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:30:00Z'));
    complete.mockClear();
    current = { durationMs: 0, endAt: null, pausedRemainingMs: 0, status: 'idle' };
    store.get.mockImplementation(key => key === 'countdown' ? current : { notificationsEnabled: false });
    store.set.mockImplementation((_key, value) => { current = value; return { ok: true }; });
    initCountdownScheduler({ onTriggered: complete });
  });
  afterEach(() => vi.useRealTimers());

  it('pauses using the persisted deadline, resumes once, and completes once', () => {
    expect(performCountdown('configure', 750_000).ok).toBe(true);
    expect(performCountdown('start').ok).toBe(true);
    vi.advanceTimersByTime(1234);
    expect(performCountdown('pause').ok).toBe(true);
    expect(current.pausedRemainingMs).toBe(748_766);
    vi.advanceTimersByTime(800_000);
    expect(complete).not.toHaveBeenCalled();
    expect(performCountdown('resume').ok).toBe(true);
    const deadline = current.endAt;
    expect(performCountdown('resume').ok).toBe(false);
    expect(current.endAt).toBe(deadline);
    vi.advanceTimersByTime(748_766);
    expect(current.status).toBe('completed');
    expect(complete).toHaveBeenCalledTimes(1);
    expect(performCountdown('start').ok).toBe(true);
    expect(current.endAt - Date.now()).toBe(750_000);
  });

  it('leaves the existing timer scheduled if a pause write fails', () => {
    performCountdown('configure', 1000);
    performCountdown('start');
    store.set.mockReturnValueOnce({ ok: false, error: 'WRITE_FAILED' });
    expect(performCountdown('pause').ok).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
