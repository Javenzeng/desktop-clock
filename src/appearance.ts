import type { AppSettings } from './electron';

export type ResolvedTheme = 'light' | 'dark';

export function resolveTheme(
  theme: AppSettings['theme'],
  prefersDark: boolean,
): ResolvedTheme {
  if (theme === 'light' || theme === 'dark') return theme;
  return prefersDark ? 'dark' : 'light';
}

export function bindAppearance(
  theme: AppSettings['theme'],
  onResolvedTheme?: (theme: ResolvedTheme) => void,
) {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const resolvedTheme = resolveTheme(theme, query.matches);
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    onResolvedTheme?.(resolvedTheme);
  };
  apply();
  if (theme !== 'system') return () => undefined;
  query.addEventListener('change', apply);
  return () => query.removeEventListener('change', apply);
}
