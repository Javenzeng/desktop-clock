export interface WorldClockTimePresentation {
  dayPeriod: string;
  time: string;
}

export function formatWorldClockTime(
  date: Date,
  timezone: string,
  locale: string,
  hourCycle: 'h12' | 'h23',
): WorldClockTimePresentation {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle,
    }).formatToParts(date);
    const dayPeriod = parts.find(part => part.type === 'dayPeriod')?.value || '';
    const time = parts
      .filter(part => part.type !== 'dayPeriod')
      .map(part => part.value)
      .join('')
      .trim();
    return { dayPeriod, time };
  } catch {
    return { dayPeriod: '', time: '--:--' };
  }
}

