import { describe, expect, it } from 'vitest';
import { formatWorldClockTime } from '../src/features/world-clock/timePresentation';

describe('formatWorldClockTime', () => {
  const instant = new Date('2026-08-05T05:31:00.000Z');

  it('separates the localized day period from the numeric time', () => {
    const result = formatWorldClockTime(instant, 'Asia/Shanghai', 'zh-CN', 'h12');
    expect(result.dayPeriod).toBe('下午');
    expect(result.time).toMatch(/^0?1:31$/);
  });

  it('omits the day period for a 24-hour clock', () => {
    expect(formatWorldClockTime(instant, 'Asia/Shanghai', 'zh-CN', 'h23')).toEqual({
      dayPeriod: '',
      time: '13:31',
    });
  });

  it('returns a stable fallback for an invalid timezone', () => {
    expect(formatWorldClockTime(instant, 'Invalid/Timezone', 'zh-CN', 'h12')).toEqual({
      dayPeriod: '',
      time: '--:--',
    });
  });
});
