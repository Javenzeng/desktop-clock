import { describe, expect, it, vi } from 'vitest';
import { bindAppearance, resolveTheme } from '../src/appearance';

describe('resolveTheme', () => {
  it('honors explicit light and dark themes', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('resolves system theme from the operating-system preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});

describe('bindAppearance', () => {
  it('reports the resolved theme when system appearance changes', () => {
    let prefersDark = false;
    let listener: (() => void) | undefined;
    const query = {
      get matches() { return prefersDark; },
      addEventListener: (_type: string, callback: () => void) => { listener = callback; },
      removeEventListener: () => undefined,
    };
    vi.stubGlobal('window', { matchMedia: () => query });
    vi.stubGlobal('document', { documentElement: { dataset: {}, style: {} } });
    const resolved: string[] = [];

    const cleanup = bindAppearance('system', theme => resolved.push(theme));
    prefersDark = true;
    listener?.();
    cleanup();

    expect(resolved).toEqual(['light', 'dark']);
    vi.unstubAllGlobals();
  });
});
