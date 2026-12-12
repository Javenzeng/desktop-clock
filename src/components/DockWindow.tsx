import { windowHidden, watchVisibility } from '../windowVisibility';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import CompactDockView from './CompactDockView';
import type { AppSettings, DockState, StoreResult, WorldClockData } from '../electron';
import { buildWorldLocationOptions, findWorldLocation } from '../data/worldLocations';
import { setLocale, useI18n } from '../i18n';

interface Drag {
  id: number;
  x: number;
  y: number;
  start?: Promise<StoreResult>;
  frame?: number;
}

export default function DockWindow() {
  const { locale, t } = useI18n();
  const [{ mode, edge, side }, setDock] = useState<DockState>({ mode: 'dial', side: 'right' });
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [clocks, setClocks] = useState<WorldClockData[]>([]);
  const [now, setNow] = useState(new Date());
  const [saveError, setSaveError] = useState(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const expandTimer = useRef<number | undefined>(undefined);
  const secondClick = useRef(false);
  const revealTimer = useRef<number | undefined>(undefined);
  const surface = useRef<HTMLDivElement>(null);
  const options = useMemo(() => buildWorldLocationOptions(locale), [locale]);

  useEffect(() => {
    document.documentElement.dataset.window = 'dock';
    const loadSettings = async () => {
      const data = await window.desktop.store.get('settings');
      if (data) { setSettings(data); setLocale(data.locale); }
    };
    const loadClocks = async () => setClocks(await window.desktop.store.get('worldClocks') || []);
    void loadSettings();
    void loadClocks();
    let receivedState = false;
    const stopFold = window.desktop.dock.onFold(folding => {
      surface.current?.classList.toggle('dock-folding', folding);
    });
    const stopState = window.desktop.dock.onStateChange(state => {
      surface.current?.classList.remove('dock-folding');
      receivedState = true;
      setDock(state);
    });
    void window.desktop.dock.getState().then(state => { if (!receivedState) setDock(state); });
    const stopError = window.desktop.dock.onSaveError(() => setSaveError(true));
    const stopStore = window.desktop.store.onChanged(key => {
      if (key === 'settings') void loadSettings();
      if (key === 'worldClocks') void loadClocks();
    });
    const clearKeyboardFocus = () => {
      if (surface.current) delete surface.current.dataset.keyboard;
      window.clearTimeout(expandTimer.current);
      expandTimer.current = undefined;
      window.clearTimeout(revealTimer.current);
    };
    const release = (event: PointerEvent) => {
      if (event.isPrimary && (event.button === 0 || event.type === 'pointercancel')) window.desktop.dock.activity('release');
    };
    const keyboard = () => {
      if (surface.current) surface.current.dataset.keyboard = 'true';
      window.desktop.dock.activity('keyboard');
    };
    window.addEventListener('keydown', keyboard, true);
    window.addEventListener('blur', clearKeyboardFocus);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    const stopVisibility = watchVisibility(clearKeyboardFocus);
    return () => {
      stopFold(); stopState(); stopStore(); stopError();
      receivedState = true;
      clearKeyboardFocus();
      if (drag.current?.frame) cancelAnimationFrame(drag.current.frame);
      window.removeEventListener('keydown', keyboard, true);
      window.removeEventListener('blur', clearKeyboardFocus);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      stopVisibility();
    };
  }, []);

  const showTime = mode !== 'edge';
  useEffect(() => {
    if (!showTime) return;
    let timer: number | undefined;
    const updateClock = () => {
      window.clearTimeout(timer);
      if (windowHidden()) return;
      const timestamp = Date.now();
      setNow(new Date(timestamp));
      timer = window.setTimeout(updateClock, 60_000 - timestamp % 60_000);
    };
    updateClock();
    const stopVisibility = watchVisibility(updateClock);
    return () => {
      window.clearTimeout(timer);
      stopVisibility();
    };
  }, [showTime]);

  useEffect(() => {
    window.clearTimeout(expandTimer.current);
    expandTimer.current = undefined;
    window.clearTimeout(revealTimer.current);
    if (document.hasFocus() && surface.current?.dataset.keyboard === 'true') {
      surface.current.querySelector<HTMLButtonElement>('[data-dock-focus]')?.focus({ preventScroll: true });
    }
    if (mode !== 'panel') return;
    const leavePanel = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        void window.desktop.dock.collapse();
      }
    };
    window.addEventListener('keydown', leavePanel);
    return () => window.removeEventListener('keydown', leavePanel);
  }, [mode]);

  const clock = clocks.find(item => item.id === settings?.dialClockId);
  const city = clock && (findWorldLocation(options, clock.timezone, clock.name)?.city || clock.name);
  const hourCycle = settings?.hourCycle || 'h23';
  const formatter = useMemo(() => new Intl.DateTimeFormat(locale, {
    timeZone: clock?.timezone, hour: '2-digit', minute: '2-digit', hourCycle,
  }), [locale, clock?.timezone, hourCycle]);
  const parts = formatter.formatToParts(now);
  const period = parts.find(part => part.type === 'dayPeriod')?.value;
  const time = parts.filter(part => part.type !== 'dayPeriod').map(part => part.value).join('').trim();

  const pointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick.current = false;
    const button = (event.target as Element).closest('button');
    if (button && !button.hasAttribute('data-draggable')) return;
    (button || event.currentTarget).setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.screenX, y: event.screenY };
  };

  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    if (!active.start) {
      const dx = event.screenX - active.x;
      const dy = event.screenY - active.y;
      if (Math.hypot(dx, dy) < 5) return;
      suppressClick.current = true;
      active.start = window.desktop.dock.beginDrag(dx, dy);
    }
    if (active.frame !== undefined) return;
    active.frame = requestAnimationFrame(() => {
      active.frame = undefined;
      void active.start?.then(result => {
        if (result.ok && drag.current === active) window.desktop.dock.moveDrag();
      });
    });
  };

  const finish = (event: ReactPointerEvent<HTMLDivElement>, cancel = false) => {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    drag.current = null;
    if (active.frame !== undefined) cancelAnimationFrame(active.frame);
    if (active.start) void active.start.then(result => {
      if (result.ok) return cancel ? window.desktop.dock.cancelDrag() : window.desktop.dock.endDrag();
    });
  };

  const openMenu = () => {
    window.clearTimeout(expandTimer.current);
    expandTimer.current = undefined;
    window.clearTimeout(revealTimer.current);
    setSaveError(false);
    void window.desktop.menu.showAppMenu();
  };

  const togglePin = async () => {
    const result = await window.desktop.dock.setPinned(!settings?.panelPinned);
    setSaveError(!result.ok);
  };

  return (
    <div ref={surface} className={`dock-window dock-window-${mode}`}
      data-edge={edge || side}
      onPointerEnter={() => window.desktop.dock.activity('enter')}
      onPointerLeave={() => window.desktop.dock.activity('leave')}
      onPointerDownCapture={event => {
        event.currentTarget.dataset.keyboard = 'false';
        secondClick.current = expandTimer.current !== undefined;
        window.clearTimeout(expandTimer.current);
        expandTimer.current = undefined;
        window.clearTimeout(revealTimer.current);
        if (event.isPrimary && event.button === 0) window.desktop.dock.activity('press');
      }}
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)}
      onLostPointerCapture={event => finish(event, true)}
      onClickCapture={event => {
        if (event.detail > 0 && suppressClick.current) { event.preventDefault(); event.stopPropagation(); }
        suppressClick.current = false;
      }}
      onContextMenu={event => { event.preventDefault(); openMenu(); }}
    >
      {mode === 'edge' ? (
        <button type="button" className="dock-edge" data-dock-focus
          aria-label={t('compact.reveal')} title={t('compact.reveal')}
          onPointerEnter={event => {
            if (event.pointerType !== 'mouse' || event.buttons) return;
            window.clearTimeout(revealTimer.current);
            revealTimer.current = window.setTimeout(() => window.desktop.dock.reveal(), 120);
          }}
          onPointerLeave={() => window.clearTimeout(revealTimer.current)}
          onClick={() => window.desktop.dock.reveal()} />
      ) : mode === 'dial' ? (
        <button type="button" data-draggable data-dock-focus className="dock-dial"
          onClick={event => {
            window.clearTimeout(expandTimer.current);
            if (event.detail === 0) void window.desktop.dock.expand();
            else if (secondClick.current && event.detail >= 2) void window.desktop.window.openFull();
            else expandTimer.current = window.setTimeout(() => {
              expandTimer.current = undefined;
              void window.desktop.dock.expand();
            }, 260);
          }}
          aria-label={`${city || t('compact.localTime')} ${formatter.format(now)} · ${t('compact.expand')}`}
          title={`${city || t('compact.localTime')} · ${t('compact.dialHint')}`}>
          {period && <span className="dock-dial-period">{period}</span>}
          <strong className="dock-dial-time time-display">{time}</strong>
          {city && <span className="dock-dial-city">{city}</span>}
        </button>
      ) : (
        <CompactDockView clocks={clocks} primaryClock={clock} city={city} now={now} hourCycle={hourCycle}
          pinned={settings?.panelPinned ?? false} onPin={togglePin} onMenu={openMenu} />
      )}
      {saveError && <div className="dock-error" role="alert">{t('settings.updateFailed')}</div>}
    </div>
  );
}
