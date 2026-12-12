import { windowHidden, watchVisibility } from '../../windowVisibility';
import { useEffect, useState } from 'react';
import type { CountdownAction, CountdownData } from '../../electron';
import { t } from '../../i18n';

const initial: CountdownData = { status: 'idle', endAt: null, durationMs: 25 * 60_000, pausedRemainingMs: 0 };

export function formatRemaining(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  const hh = Math.floor(seconds / 3600);
  const mm = hh ? Math.floor(seconds / 60) % 60 : Math.floor(seconds / 60);
  return [ ...(hh ? [hh] : []), mm, seconds % 60 ].map(part => String(part).padStart(2, '0')).join(':');
}

export function useCountdown() {
  const [state, setState] = useState<CountdownData>(initial);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const value = await window.desktop.store.get('countdown');
      if (!active || !value) return;
      setNow(Date.now());
      setState(value.durationMs > 0 ? value : initial);
    };
    const offStore = window.desktop.store.onChanged(key => { if (key === 'countdown') void refresh(); });
    const offEnd = window.desktop.countdown.onTriggered(() => void refresh());
    void refresh();
    return () => { active = false; offEnd(); offStore(); };
  }, []);

  useEffect(() => {
    if (state.status !== 'running' || state.endAt === null) return;
    const endAt = state.endAt;
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      if (windowHidden()) return;
      const timestamp = Date.now();
      setNow(timestamp);
      const remaining = endAt - timestamp;
      if (remaining > 0) timer = window.setTimeout(tick, (remaining % 1000) || 1000);
    };
    tick();
    const stopVisibility = watchVisibility(tick);
    return () => { window.clearTimeout(timer); stopVisibility(); };
  }, [state.status, state.endAt]);

  async function perform(action: CountdownAction, durationMs?: number) {
    if (pending) return false;
    setPending(true);
    setError('');
    try {
      const result = await window.desktop.countdown.perform(action, durationMs);
      if (!result.ok) setError(t('countdown.failed'));
      return result.ok;
    } catch {
      setError(t('countdown.failed'));
      return false;
    } finally {
      setPending(false);
    }
  }

  const remainingMs = state.status === 'running' && state.endAt !== null ? Math.max(0, state.endAt - now)
    : state.status === 'paused' ? state.pausedRemainingMs
    : state.status === 'completed' ? 0 : state.durationMs;
  return { state, remainingMs, perform, pending, error };
}
