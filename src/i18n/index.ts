import { useEffect, useState } from 'react';
import enUS from './en-US';
import zhCN from './zh-CN';

const dicts = {
  'en-US': enUS,
  'zh-CN': zhCN
};

export type Locale = keyof typeof dicts;

let currentLocale: Locale = 'zh-CN';
let listeners: Array<(locale: Locale) => void> = [];

export function getLocale() {
  return currentLocale;
}

export function setLocale(newLocale: Locale) {
  if (dicts[newLocale] && newLocale !== currentLocale) {
    currentLocale = newLocale;
    listeners.forEach(listener => listener(currentLocale));
  }
}

function resolvePath(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (typeof current !== 'object' || current === null || !(key in current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, value);
}

export function t(path: string): string {
  const value = resolvePath(dicts[currentLocale], path);
  return typeof value === 'string' ? value : path;
}

export function useI18n() {
  const [locale, setLocalState] = useState<Locale>(currentLocale);

  useEffect(() => {
    const handler = (nextLocale: Locale) => setLocalState(nextLocale);
    listeners.push(handler);
    return () => {
      listeners = listeners.filter(listener => listener !== handler);
    };
  }, []);

  return { t, locale, changeLocale: setLocale };
}
