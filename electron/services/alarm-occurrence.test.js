import { describe, expect, it } from 'vitest';
import { computeNextOccurrence, findNextAlarm } from './alarm-occurrence.js';

describe('alarm occurrence', () => {
  it('returns a future occurrence today', () => {
    const now = new Date('2026-08-29T09:00:00');
    const result = computeNextOccurrence({ hour: 10, minute: 30, enabled: true }, now);
    expect(new Date(result.timeMs).getHours()).toBe(10);
    expect(new Date(result.timeMs).getMinutes()).toBe(30);
  });

  it('fires immediately inside the five-minute grace window if not triggered', () => {
    const now = new Date('2026-08-29T10:02:00');
    expect(computeNextOccurrence({ hour: 10, minute: 0, enabled: true }, now).timeMs).toBe(now.getTime());
  });

  it('moves an already-triggered grace-window alarm to tomorrow', () => {
    const now = new Date('2026-08-29T10:02:00');
    const today = new Date(now.getTime());
    today.setHours(10, 0, 0, 0);
    const result = computeNextOccurrence({ hour: 10, minute: 0, enabled: true, lastTriggeredAt: today.getTime() }, now);
    expect(new Date(result.timeMs).getDate()).toBe(now.getDate() + 1);
  });

  it('selects the same next alarm for UI and scheduler consumers', () => {
    const now = new Date('2026-08-29T10:02:00');
    const next = findNextAlarm([
      { id: 'later', hour: 11, minute: 0, enabled: true },
      { id: 'grace', hour: 10, minute: 0, enabled: true },
      { id: 'disabled', hour: 9, minute: 0, enabled: false },
    ], now);
    expect(next?.alarm.id).toBe('grace');
    expect(next?.timeMs).toBe(now.getTime());
  });
});
