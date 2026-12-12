import type { AlarmData } from '../../src/electron';

export function computeNextOccurrence(alarm: AlarmData, now: Date): { timeMs: number };
export function findNextAlarm(alarms: AlarmData[], now?: Date): { alarm: AlarmData; timeMs: number } | null;
