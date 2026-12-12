import type { AppSettings } from '../../electron';

export function formatNextAlarm(timeMs: number, now: Date, locale: AppSettings['locale'], hourCycle: AppSettings['hourCycle']) {
  const target = new Date(timeMs);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const relativeDay = target.toDateString() === now.toDateString() ? 0 : target.toDateString() === tomorrow.toDateString() ? 1 : null;
  const day = relativeDay === null
    ? new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(target)
    : new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(relativeDay, 'day');
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle }).format(target);
  return `${day} ${time}`;
}
