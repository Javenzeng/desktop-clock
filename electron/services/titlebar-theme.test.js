import { describe, expect, it } from 'vitest';
import { getTitleBarOverlay } from './titlebar-theme.js';

describe('getTitleBarOverlay', () => {
  it('uses a light surface and dark symbols for the light theme', () => {
    expect(getTitleBarOverlay('light')).toEqual({
      color: '#F9F7FF',
      symbolColor: '#1B1B23',
      height: 48,
    });
  });

  it('uses a dark surface and light symbols for the dark theme', () => {
    expect(getTitleBarOverlay('dark')).toEqual({
      color: '#111219',
      symbolColor: '#E7E7F1',
      height: 48,
    });
  });

  it('rejects unknown themes', () => {
    expect(getTitleBarOverlay('system')).toBeNull();
  });
});
