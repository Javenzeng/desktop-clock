import { describe, expect, it } from 'vitest';
import { dialRegion, handleBounds, handleRegion, idleDelay, nearestEdge } from './dock-idle.js';

const area = { x: -1600, y: -200, width: 1600, height: 1000 };
const settings = { panelPinned: false, autoHideDock: true };
describe('desktop idle policy', () => {
  it('keeps a floating dial, pinned panel and handle still', () => {
    expect(idleDelay('dial', settings, undefined)).toBe(0);
    expect(idleDelay('panel', { ...settings, panelPinned: true }, 'top')).toBe(0);
    expect(idleDelay('edge', settings, 'left')).toBe(0);
    expect(idleDelay('dial', { ...settings, autoHideDock: false }, 'left')).toBe(0);
  });
  it('starts separate timers for the two steps', () => {
    expect(idleDelay('panel', settings)).toBe(10000);
    expect(idleDelay('dial', settings, 'right')).toBe(30000);
  });
  it.each([['left', -1600, 30], ['right', -118, 40], ['top', -900, -200], ['bottom', -950, 682]])(
    'stays on the correct monitor at the %s edge', (edge, x, y) => {
      const b = { x, y, width: 118, height: 118 };
      expect(nearestEdge(b, area, 2)).toBe(edge);
      const h = handleBounds(b, area, edge);
      const [r] = handleRegion(edge);
      expect(nearestEdge({ ...r, x: h.x + r.x, y: h.y + r.y }, area, 0)).toBe(edge);
      expect(r.width * r.height).toBe(352);
      expect(h.x + h.width).toBeLessThanOrEqual(0);
      expect(h.y + h.height).toBeLessThanOrEqual(800);
    });
  it.each([96, 118, 152])('excludes the transparent corners of a %i DIP dial', size => {
    const rows = dialRegion(size);
    expect(rows[0].x).toBeGreaterThan(0);
    expect(rows[size / 2].width).toBe(size);
    expect(rows.every(row => row.x * 2 + row.width === size)).toBe(true);
  });
});
