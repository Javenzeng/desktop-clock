import { windowHidden, watchVisibility } from '../../windowVisibility';
import { useEffect, useState } from 'react';

// Display-only clock. Reminder delivery remains in the main process.
export function useVisibleMinute(enabled: boolean, entries: readonly unknown[]) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      if (windowHidden()) return;
      const timestamp = Date.now();
      setNow(previous => Math.floor(previous.getTime() / 60_000) === Math.floor(timestamp / 60_000)
        ? previous : new Date(timestamp));
      timer = window.setTimeout(refresh, 60_000 - timestamp % 60_000);
    };
    refresh();
    const stopVisibility = watchVisibility(refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      stopVisibility();
      window.removeEventListener('focus', refresh);
    };
  }, [enabled, entries]);
  return now;
}
