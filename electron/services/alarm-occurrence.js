const GRACE_PERIOD_MS = 5 * 60 * 1000;

export function computeNextOccurrence(alarm, now) {
  const target = new Date(now.getTime());
  target.setHours(alarm.hour, alarm.minute, 0, 0);

  const targetTime = target.getTime();
  const nowTime = now.getTime();
  if (targetTime > nowTime) return { timeMs: targetTime };

  if (nowTime - targetTime <= GRACE_PERIOD_MS
    && (!alarm.lastTriggeredAt || alarm.lastTriggeredAt < targetTime)) {
    return { timeMs: nowTime };
  }

  target.setDate(target.getDate() + 1);
  return { timeMs: target.getTime() };
}

export function findNextAlarm(alarms, now = new Date()) {
  return (Array.isArray(alarms) ? alarms : [])
    .filter(alarm => alarm?.enabled)
    .map(alarm => ({ alarm, ...computeNextOccurrence(alarm, now) }))
    .sort((a, b) => a.timeMs - b.timeMs)[0] || null;
}
