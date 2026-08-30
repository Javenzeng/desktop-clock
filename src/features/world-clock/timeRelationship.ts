export interface TimeRelationship {
  dayLabel: string;
  offsetLabel: string;
  offsetMinutes: number;
  isDaytime: boolean;
}

interface WallClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function getWallClockParts(date: Date, timezone: string): WallClockParts {
  const values = new Map(
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date).map(part => [part.type, part.value]),
  );
  return {
    year: Number(values.get('year')),
    month: Number(values.get('month')),
    day: Number(values.get('day')),
    hour: Number(values.get('hour')),
    minute: Number(values.get('minute')),
  };
}

function asWallClockTimestamp(parts: WallClockParts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

function asWallClockDay(parts: WallClockParts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function formatOffset(offsetMinutes: number, locale: string) {
  if (offsetMinutes === 0) return locale === 'zh-CN' ? '同一时间' : 'Same time';
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  const amount = locale === 'zh-CN'
    ? `${hours ? `${hours} 小时` : ''}${minutes ? `${hours ? ' ' : ''}${minutes} 分钟` : ''}`
    : `${hours ? `${hours}h` : ''}${minutes ? `${hours ? ' ' : ''}${minutes}m` : ''}`;
  if (locale === 'zh-CN') return `${offsetMinutes > 0 ? '快' : '慢'} ${amount}`;
  return `${amount} ${offsetMinutes > 0 ? 'ahead' : 'behind'}`;
}

export function getTimeRelationship(
  date: Date,
  timezone: string,
  locale: string,
  localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): TimeRelationship {
  try {
    const target = getWallClockParts(date, timezone);
    const local = getWallClockParts(date, localTimezone);
    const dayDelta = Math.round((asWallClockDay(target) - asWallClockDay(local)) / 86_400_000);
    const dayLabel = locale === 'zh-CN'
      ? ({ '-1': '昨天', '0': '今天', '1': '明天' }[String(dayDelta)] || '')
      : ({ '-1': 'Yesterday', '0': 'Today', '1': 'Tomorrow' }[String(dayDelta)] || '');
    const offsetMinutes = Math.round((asWallClockTimestamp(target) - asWallClockTimestamp(local)) / 60_000);
    return {
      dayLabel,
      offsetLabel: formatOffset(offsetMinutes, locale),
      offsetMinutes,
      isDaytime: target.hour >= 7 && target.hour < 19,
    };
  } catch {
    return { dayLabel: '', offsetLabel: '', offsetMinutes: 0, isDaytime: true };
  }
}
