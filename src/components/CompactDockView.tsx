import { windowHidden, watchVisibility } from '../windowVisibility';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, ArrowUpRight, ChevronRight, ChevronsDownUp, Ellipsis, Globe2, MapPin, Pin, Timer } from 'lucide-react';
import type { AppSettings, NextAlarmData, WorldClockData } from '../electron';
import { buildWorldLocationOptions, findWorldLocation, formatTimezoneOffset } from '../data/worldLocations';
import { formatNextAlarm } from '../features/alarms/nextAlarmText';
import { useCountdown, formatRemaining } from '../features/countdown/useCountdown';
import { formatWorldClockTime } from '../features/world-clock/timePresentation';
import { useI18n } from '../i18n';
import './CompactDockView.css';

interface CompactDockViewProps {
  clocks: WorldClockData[];
  primaryClock?: WorldClockData;
  city?: string;
  now: Date;
  hourCycle: AppSettings['hourCycle'];
  pinned: boolean;
  onPin: () => void;
  onMenu: () => void;
}

export default function CompactDockView({ clocks, primaryClock, city, now, hourCycle, pinned, onPin, onMenu }: CompactDockViewProps) {
  const { t, locale } = useI18n();
  const [nextAlarm, setNextAlarm] = useState<NextAlarmData | null>(null);
  const { state, remainingMs, perform, pending, error } = useCountdown();
  const panelRef = useRef<HTMLDivElement>(null);
  const minute = Math.floor(now.getTime() / 60_000);
  const primaryZone = useMemo(() => primaryClock?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone, [primaryClock?.timezone]);
  const options = useMemo(() => buildWorldLocationOptions(locale), [locale]);
  const readings = useMemo(() => {
    const instant = new Date(minute * 60_000);
    const primary = formatWorldClockTime(instant, primaryZone, locale, hourCycle);
    const date = new Intl.DateTimeFormat(locale, { timeZone: primaryZone, month: 'short', day: 'numeric' }).format(instant);
    const weekday = new Intl.DateTimeFormat(locale, { timeZone: primaryZone, weekday: 'long' }).format(instant);
    const cities = clocks.filter(clock => clock.id !== primaryClock?.id).map(clock => ({
      id: clock.id,
      name: findWorldLocation(options, clock.timezone, clock.name)?.city || clock.name,
      offset: formatTimezoneOffset(clock.timezone, locale, instant),
      time: new Intl.DateTimeFormat(locale, { timeZone: clock.timezone, hour: '2-digit', minute: '2-digit', hourCycle }).format(instant),
    }));
    return { primary, date, weekday, cities };
  }, [minute, primaryZone, primaryClock?.id, clocks, options, locale, hourCycle]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(() => {
      // The outer window leaves 2 CSS px on each edge for antialiasing.
      window.desktop.dock.setPanelHeight(panel.offsetHeight + 4);
    });
    observer.observe(panel, { box: 'border-box' });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const refresh = () => { if (!windowHidden()) void window.desktop.alarms.getNext().then(setNextAlarm); };
    refresh();
    const stopStore = window.desktop.store.onChanged(key => { if (key === 'alarms') refresh(); });
    const stopTrigger = window.desktop.alarms.onTriggered(refresh);
    const stopVisibility = watchVisibility(refresh);
    return () => { stopStore(); stopTrigger(); stopVisibility(); };
  }, []);

  const isTimed = state.status === 'running' || state.status === 'paused';
  const openWorld = () => void window.desktop.window.openFull('world');
  const openTimer = () => void window.desktop.window.openFull('countdown');
  const openAlarm = () => void window.desktop.window.openFull('alarm');

  return (
    <div className="compact-dock-view" ref={panelRef}>
      <header className="compact-toolbar">
        <span className="compact-place" title={city}><MapPin size={14} aria-hidden="true" /><strong>{city || t('compact.localTime')}</strong></span>
        <div className="compact-toolbar-actions">
          <button type="button" onClick={onPin} aria-pressed={pinned} aria-label={t('compact.pin')}
            title={t(pinned ? 'compact.unpin' : 'compact.pin')}><Pin size={15} fill={pinned ? 'currentColor' : 'none'} /></button>
          <button type="button" onClick={() => void window.desktop.window.openFull()}
            aria-label={t('compact.openMain')} title={t('compact.openMain')}><ArrowUpRight size={18} /></button>
          <button type="button" data-dock-focus className="dock-collapse" onClick={() => void window.desktop.dock.collapse()}
            aria-label={t('compact.collapse')} title={t('compact.collapse')}><ChevronsDownUp size={15} />{t('compact.collapseShort')}</button>
          <button type="button" onClick={onMenu} aria-haspopup="menu" aria-label={t('app.menu')} title={t('app.menu')}><Ellipsis size={18} /></button>
        </div>
      </header>

      <button type="button" data-draggable className="compact-local-card" onClick={openWorld} title={t('nav.world')}>
        <span className="compact-time-group">
          <strong className="compact-local-time time-display">{readings.primary.time}</strong>
          {readings.primary.dayPeriod && <small>{readings.primary.dayPeriod}</small>}
        </span>
        <span className="compact-calendar"><b>{readings.date}</b><span>{readings.weekday}</span></span>
      </button>
      {primaryClock?.note && <div className="compact-primary-note" title={primaryClock.note}>{primaryClock.note}</div>}

      <div className={isTimed || nextAlarm ? 'compact-agenda has-task' : 'compact-agenda'}>
        {isTimed ? (
          <div className="compact-active-task">
            <button type="button" className="compact-task-detail" onClick={openTimer}>
              <Timer size={16} /><span>{t(state.status === 'paused' ? 'countdown.paused' : 'compact.timer')}</span>
              <strong className="time-display">{formatRemaining(remainingMs)}</strong>
            </button>
            <button type="button" className="compact-task-control" disabled={pending} onClick={() => void perform(state.status === 'paused' ? 'resume' : 'pause')}>
              {t(state.status === 'paused' ? 'countdown.resume' : 'countdown.pause')}
            </button>
          </div>
        ) : (
          <button className="compact-shortcut" type="button" onClick={openTimer}>
            <Timer size={16} /><span>{t('compact.timer')}</span><ChevronRight size={14} />
          </button>
        )}
        {nextAlarm ? (
          <button type="button" className="compact-agenda-alarm" onClick={openAlarm}>
            <AlarmClock size={16} /><span><small>{t('compact.nextAlarm')} · {t('compact.localTime')}</small>
              <strong>{nextAlarm.label && nextAlarm.label + ' · '}{formatNextAlarm(nextAlarm.timeMs, now, locale, hourCycle)}</strong></span>
            <ChevronRight size={14} />
          </button>
        ) : (
          <button className="compact-shortcut" type="button" onClick={openAlarm}>
            <AlarmClock size={16} /><span>{t('nav.alarm')}</span><ChevronRight size={14} />
          </button>
        )}
      </div>
      {error && <div role="alert" className="compact-error">{error}</div>}

      {readings.cities.length > 0 && (
        <section className="compact-section" aria-label={t('compact.worldClocks')}>
          <button type="button" className="compact-section-heading" onClick={openWorld}>
            <Globe2 size={13} /><span>{t('compact.worldClocks')}</span>
            <b>{readings.cities.length}</b><ChevronRight size={13} />
          </button>
          <div className="compact-clock-list" tabIndex={readings.cities.length > 4 ? 0 : undefined}
            role="region" aria-label={t('compact.worldClocks')}>
            {readings.cities.map(clock => (
              <button type="button" className="compact-clock-row" key={clock.id} onClick={openWorld}>
                <strong className="compact-city-name" title={clock.name}>{clock.name}</strong>
                <small className="compact-zone">{clock.offset}</small>
                <span className="compact-clock-time time-display">{clock.time}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
