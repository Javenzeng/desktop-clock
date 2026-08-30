import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import CompactDockView from './CompactDockView';
import type { AppSettings, DockState, WorldClockData } from '../electron';
import { buildWorldLocationOptions, findWorldLocation } from '../data/worldLocations';
import { setLocale, useI18n } from '../i18n';

const DEFAULT_STATE: DockState = { mode: 'dial', pinned: false, side: 'right' };
const DRAG_THRESHOLD = 5;

interface ActiveDrag {
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  beginPromise: Promise<{ ok: boolean }>;
}

export default function DockWindow() {
  const { locale } = useI18n();
  const [dockState, setDockState] = useState<DockState>(DEFAULT_STATE);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [clocks, setClocks] = useState<WorldClockData[]>([]);
  const [now, setNow] = useState(new Date());
  const expandTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const locationOptions = useMemo(() => buildWorldLocationOptions(locale), [locale]);

  const clearTimers = () => {
    if (expandTimerRef.current !== null) window.clearTimeout(expandTimerRef.current);
    if (collapseTimerRef.current !== null) window.clearTimeout(collapseTimerRef.current);
    expandTimerRef.current = null;
    collapseTimerRef.current = null;
  };

  const loadData = async () => {
    const [storedSettings, storedClocks] = await Promise.all([
      window.desktop.store.get('settings'),
      window.desktop.store.get('worldClocks'),
    ]);
    if (storedSettings) {
      setSettings(storedSettings);
      setLocale(storedSettings.locale);
      document.documentElement.classList.toggle('reduce-motion', storedSettings.reduceMotion);
    }
    if (storedClocks) setClocks(storedClocks);
  };

  useEffect(() => {
    document.documentElement.dataset.window = 'dock';
    void Promise.all([window.desktop.dock.getState(), loadData()]).then(([state]) => setDockState(state));
    const unsubscribeState = window.desktop.dock.onStateChange(setDockState);
    const unsubscribeStore = window.desktop.store.onChanged(key => {
      if (key === 'settings' || key === 'worldClocks') void loadData();
    });
    const handleVisibility = () => {
      document.documentElement.classList.toggle('window-hidden', document.hidden);
      if (!document.hidden) setNow(new Date());
    };
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimers();
      dragRef.current = null;
      if (dragFrameRef.current !== null) window.cancelAnimationFrame(dragFrameRef.current);
      unsubscribeState();
      unsubscribeStore();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(timer);
    };
  }, []);

  const firstClock = clocks[0];
  const location = firstClock ? findWorldLocation(locationOptions, firstClock.timezone, firstClock.name) : undefined;
  const timezone = firstClock?.timezone;
  const hourCycle = settings?.hourCycle || 'h23';
  const timeFormatter = new Intl.DateTimeFormat(locale, {
    ...(timezone ? { timeZone: timezone } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle,
  });
  const timeParts = timeFormatter.formatToParts(now);
  const dayPeriod = timeParts.find(part => part.type === 'dayPeriod')?.value || '';
  const dialTime = timeParts
    .filter(part => part.type !== 'dayPeriod')
    .map(part => part.value)
    .join('')
    .trim();
  const accessibleTime = timeFormatter.format(now);
  const dialLabel = location?.city || firstClock?.name || (locale === 'zh-CN' ? '本地时间' : 'Local time');
  const seconds = Number(new Intl.DateTimeFormat('en-US', {
    ...(timezone ? { timeZone: timezone } : {}),
    second: '2-digit',
    hourCycle: 'h23',
  }).format(now));
  const dialStyle = { '--dial-progress': `${seconds * 6}deg` } as CSSProperties;

  const expandNow = () => {
    clearTimers();
    void window.desktop.dock.expand();
  };

  const scheduleExpand = () => {
    clearTimers();
    if (dockState.mode !== 'dial' || dragRef.current) return;
    expandTimerRef.current = window.setTimeout(() => {
      expandTimerRef.current = null;
      void window.desktop.dock.expand();
    }, 1500);
  };

  const scheduleCollapse = () => {
    clearTimers();
    if (dockState.mode !== 'panel' || dockState.pinned || dragRef.current) return;
    collapseTimerRef.current = window.setTimeout(() => {
      collapseTimerRef.current = null;
      void window.desktop.dock.collapse();
    }, 800);
  };

  const beginPointerDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || dragRef.current) return;
    clearTimers();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.screenX,
      startY: event.screenY,
      moved: false,
      beginPromise: window.desktop.dock.beginDrag(),
    };
  };

  const movePointerDrag = (event: ReactPointerEvent<HTMLElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const distance = Math.hypot(event.screenX - active.startX, event.screenY - active.startY);
    if (!active.moved && distance >= DRAG_THRESHOLD) active.moved = true;
    if (!active.moved) return;
    if (dragFrameRef.current !== null) return;
    dragFrameRef.current = window.requestAnimationFrame(() => {
      dragFrameRef.current = null;
      void active.beginPromise.then(result => {
        if (result.ok && dragRef.current === active) window.desktop.dock.moveDrag();
      });
    });
  };

  const finishPointerDrag = async (event: ReactPointerEvent<HTMLElement>, clickAction?: () => void) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (dragFrameRef.current !== null) {
      window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const started = await active.beginPromise;
    if (active.moved) {
      if (started.ok) {
        window.desktop.dock.moveDrag();
        await window.desktop.dock.endDrag();
      }
      return;
    }
    if (started.ok) await window.desktop.dock.cancelDrag();
    clickAction?.();
  };

  const cancelPointerDrag = async (event: ReactPointerEvent<HTMLElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (dragFrameRef.current !== null) {
      window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    }
    const started = await active.beginPromise;
    if (started.ok) await window.desktop.dock.cancelDrag();
  };

  const handlePinnedChange = async (pinned: boolean) => {
    clearTimers();
    await window.desktop.dock.setPinned(pinned);
  };

  if (dockState.mode === 'dial') {
    return (
      <div className="dock-window dock-window-dial" onMouseEnter={scheduleExpand} onMouseLeave={clearTimers}>
        <button
          type="button"
          className="dock-dial"
          style={dialStyle}
          onPointerDown={beginPointerDrag}
          onPointerMove={movePointerDrag}
          onPointerUp={(event: ReactPointerEvent<HTMLButtonElement>) => void finishPointerDrag(event, expandNow)}
          onPointerCancel={(event: ReactPointerEvent<HTMLButtonElement>) => void cancelPointerDrag(event)}
          aria-label={`${dialLabel} ${accessibleTime}`}
          title={`${dialLabel} · ${locale === 'zh-CN' ? '拖动可移动，单击可展开' : 'Drag to move, click to expand'}`}
        >
          <span className="dock-dial-glow" aria-hidden="true" />
          {dayPeriod && <span className="dock-dial-period">{dayPeriod}</span>}
          <strong className={`dock-dial-time time-display${dayPeriod ? ' has-period' : ''}`}>{dialTime}</strong>
        </button>
      </div>
    );
  }

  return (
    <div className="dock-window dock-window-panel" onMouseEnter={clearTimers} onMouseLeave={scheduleCollapse}>
      <CompactDockView
        pinned={dockState.pinned}
        onPinnedChange={pinned => void handlePinnedChange(pinned)}
        onOpenTab={tab => void window.desktop.window.openFull(tab)}
        onOpenSettings={() => void window.desktop.window.openSettings()}
        onDragPointerDown={beginPointerDrag}
        onDragPointerMove={movePointerDrag}
        onDragPointerUp={event => void finishPointerDrag(event)}
        onDragPointerCancel={event => void cancelPointerDrag(event)}
      />
    </div>
  );
}
