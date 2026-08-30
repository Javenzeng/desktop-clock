import { describe, expect, it } from 'vitest';
import { getTimeRelationship } from '../src/features/world-clock/timeRelationship';

describe('getTimeRelationship', () => {
  it('describes an earlier zone on the same local day', () => {
    expect(getTimeRelationship(
      new Date('2026-08-05T12:00:00.000Z'),
      'America/Bogota',
      'zh-CN',
      'Asia/Shanghai',
    )).toMatchObject({ dayLabel: '今天', offsetLabel: '慢 13 小时', offsetMinutes: -780 });
  });

  it('distinguishes yesterday and tomorrow across date lines', () => {
    const instant = new Date('2026-08-05T01:00:00.000Z');
    expect(getTimeRelationship(instant, 'America/Los_Angeles', 'zh-CN', 'Asia/Shanghai').dayLabel).toBe('昨天');
    expect(getTimeRelationship(instant, 'Pacific/Kiritimati', 'zh-CN', 'America/Los_Angeles').dayLabel).toBe('明天');
  });

  it('formats half-hour offsets in English', () => {
    expect(getTimeRelationship(
      new Date('2026-08-05T12:00:00.000Z'),
      'Asia/Kolkata',
      'en-US',
      'Europe/London',
    ).offsetLabel).toBe('4h 30m ahead');
  });
});
