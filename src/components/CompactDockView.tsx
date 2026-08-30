import { useEffect, useMemo, useState } from 'react';
import type { PointerEventHandler } from 'react';
import {
  AlarmClock,
  ChevronRight,
  Globe2,
  Maximize2,
  Pin,
  PinOff,
  Settings,
  Timer,
} from 'lucide-react';
import type { AppSettings, AppTab, CountdownData, NextAlarmData, StoreKey, WorldClockData } from '../electron';
import { buildWorldLocationOptions, findWorldLocation } from '../data/worldLocations';
import { useI18n } from '../i18n';

interface CompactDockViewProps {
  pinned: boolean;
  onPinnedChange: (pinned: boolean) => void;
  onOpenTab: (tab: AppTab) => void;
  onOpenSettings: () => void;
  onDragPointerDown: PointerEventHandler<HTMLDivElement>;
  onDragPointerMove: PointerEventHandler<HTMLDivElement>;
  onDragPointerUp: PointerEventHandler<HTMLDivElement>;
  onDragPointerCancel: PointerEventHandler<HTMLDivElement>;
}

const DEFAULT_COUNTDOWN: CountdownData = {
  durationMs: 0,
  endAt: null,
  pausedRemainingMs: 0,
  status: 'idle',
};

function formatDuration(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function CompactDockView({ pinned, onPinnedChange, onOpenTab, onOpenSettings, onDragPointerDown, onDragPointerMove, onDragPointerUp, onDragPointerCancel }: CompactDockViewProps) {
  const { t, locale } = useI18n();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [clocks, setClocks] = useState<WorldClockData[]>([]);
  const [nextAlarm, setNextAlarm] = useState<NextAlarmData | null>(null);
  const [countdown, setCountdown] = useState<CountdownData>(DEFAULT_COUNTDOWN);
  const [hourCycle, setHourCycle] = useState<AppSettings['hourCycle']>('h23');

  const locationOptions = useMemo(() => buildWorldLocationOptions(locale), [locale]);
  const countdownRemaining = countdown.status === 'running' && countdown.endAt !== null
    ? Math.max(0, countdown.endAt - currentTime.getTime())
    : countdown.status === 'paused'
      ? countdown.pausedRemainingMs
      : 0;

  const loadClocks = async () => {
    const storedClocks = await window.desktop.store.get('worldClocks');
    if (storedClocks) setClocks(storedClocks);
  };

  const loadNextAlarm = async () => {
    setNextAlarm(await window.desktop.alarms.getNext());
  };

  const loadCountdown = async () => {
    const storedCountdown = await window.desktop.store.get('countdown');
    if (storedCountdown) setCountdown(storedCountdown);
  };

  const loadSettings = async () => {
    const storedSettings = await window.desktop.store.get('settings');
    if (storedSettings?.hourCycle) setHourCycle(storedSettings.hourCycle);
  };

  const refreshByKey = (key: StoreKey) => {
    if (key === 'worldClocks') void loadClocks();
    else if (key === 'alarms') void loadNextAlarm();
    else if (key === 'countdown') void loadCountdown();
    else if (key === 'settings') void loadSettings();
  };

  useEffect(() => {
    void Promise.all([loadClocks(), loadNextAlarm(), loadCountdown(), loadSettings()]);
    const unsubscribeStore = window.desktop.store.onChanged(refreshByKey);
    const unsubscribeAlarm = window.desktop.alarms.onTriggered(() => void loadNextAlarm());
    const timer = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => {
      unsubscribeStore();
      unsubscribeAlarm();
      window.clearInterval(timer);
    };
  }, []);

  const primaryClock = clocks[0];
  const primaryLocation = primaryClock
    ? findWorldLocation(locationOptions, primaryClock.timezone, primaryClock.name)
    : undefined;
  const primaryTime = new Intl.DateTimeFormat(locale, {
    ...(primaryClock ? { timeZone: primaryClock.timezone } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle,
  }).format(currentTime);
  const primaryDate = new Intl.DateTimeFormat(locale, {
    ...(primaryClock ? { timeZone: primaryClock.timezone } : {}),
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(currentTime);
  const primaryLabel = primaryLocation?.city || primaryClock?.name || t('compact.localTime');

  return (
    <div className="compact-dock-view">
      <div className="compact-toolbar">
        <div
          className="compact-drag-handle"
          title={t('compact.dragToMove')}
          onPointerDown={onDragPointerDown}
          onPointerMove={onDragPointerMove}
          onPointerUp={onDragPointerUp}
          onPointerCancel={onDragPointerCancel}
        >
          <div className="compact-grip" aria-hidden="true" />
        </div>
        <div className="compact-toolbar-actions no-drag">
          <button type="button" onClick={() => onPinnedChange(!pinned)} aria-label={pinned ? t('compact.unpin') : t('compact.pin')} title={pinned ? t('compact.unpin') : t('compact.pin')}>
            {pinned ? <PinOff size={15} /> : <Pin size={15} />}
          </button>
          <button type="button" onClick={onOpenSettings} aria-label={t('nav.settings')} title={t('nav.settings')}>
            <Settings size={15} />
          </button>
          <button type="button" onClick={() => onOpenTab('world')} aria-label={t('compact.openFull')} title={t('compact.openFull')}>
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      <button type="button" className="compact-local-card" onClick={() => onOpenTab('world')}>
        <span className="compact-eyebrow">{primaryLabel}</span>
        <span className="compact-local-orbit">
          <strong className="compact-local-time time-display">{primaryTime}</strong>
        </span>
        <span className="compact-local-date">{primaryDate}</span>
        {primaryClock?.note && <span className="compact-primary-note" title={primaryClock.note}>{primaryClock.note}</span>}
      </button>

      <section className="compact-section" aria-label={t('compact.worldClocks')}>
        <div className="compact-section-heading">
          <span><Globe2 size={15} /> {t('compact.worldClocks')}</span>
          <button type="button" onClick={() => onOpenTab('world')} aria-label={t('compact.openFull')}>
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="compact-clock-list">
          {clocks.length <= 1 ? (
            <button type="button" className="compact-empty-action" onClick={() => onOpenTab('world')}>
              {clocks.length === 0 ? t('compact.noClocks') : t('compact.addMoreClocks')}
            </button>
          ) : clocks.slice(1, 4).map(clock => {
            const location = findWorldLocation(locationOptions, clock.timezone, clock.name);
            const city = location?.city || clock.name;
            const time = new Intl.DateTimeFormat(locale, {
              timeZone: clock.timezone,
              hour: '2-digit',
              minute: '2-digit',
              hourCycle,
            }).format(currentTime);
            return (
              <button key={clock.id} type="button" className="compact-clock-row" onClick={() => onOpenTab('world')}>
                <span className="compact-clock-copy">
                  <strong>{city}</strong>
                  {clock.note && <span title={clock.note}>{clock.note}</span>}
                </span>
                <span className="compact-clock-time time-display">{time}</span>
              </button>
            );
          })}
        </div>
        {clocks.length > 4 && <div className="compact-more">+{clocks.length - 4} {t('compact.more')}</div>}
      </section>

      <div className="compact-quick-grid">
        <button type="button" className="compact-quick-card" onClick={() => onOpenTab('countdown')}>
          <Timer size={17} />
          <span>
            <small>{t('compact.timer')}</small>
            <strong className="time-display">
              {countdownRemaining > 0 ? formatDuration(countdownRemaining) : t('compact.noTimer')}
            </strong>
          </span>
        </button>
        <button type="button" className="compact-quick-card" onClick={() => onOpenTab('alarm')}>
          <AlarmClock size={17} />
          <span>
            <small>{t('compact.nextAlarm')}</small>
            <strong>
              {nextAlarm
                ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle }).format(new Date(nextAlarm.timeMs))
                : t('compact.noAlarm')}
            </strong>
          </span>
        </button>
      </div>

      <button type="button" className="compact-expand-button" onClick={() => onOpenTab('world')}>
        {t('compact.openFull')}
      </button>
    </div>
  );
}
