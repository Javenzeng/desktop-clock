import { describe, expect, it } from 'vitest';
import { createDockPlacement, getDockBounds, getDockDragBounds, snapDockBounds } from '../electron/services/window-layout.js';

const workArea = { x: -1600, y: -200, width: 1600, height: 1000 };

describe('Dock drag size and positioning', () => {
  it('keeps the panel at its measured height after repeated fractional-DPI bounds reads', () => {
    let bounds = { x: -800, y: 100, width: 340, height: 287 };
    for (let i = 0; i < 20; i++) {
      const readback = { ...bounds, width: bounds.width + 1, height: bounds.height + 2 };
      bounds = getDockDragBounds(readback, { x: 20, y: 40 }, { x: 23, y: 42 }, workArea, 'panel', 'large', 287);
    }
    expect(bounds).toEqual({ x: -740, y: 140, width: 340, height: 287 });
  });

  it.each([['small', 96], ['standard', 118], ['large', 152]])('preserves %s dial size and snapped edge when switching views', (size, diameter) => {
    const origin = { x: -200, y: 85, width: 452, height: 516 };
    const dragged = getDockDragBounds(origin, { x: 100, y: 200 }, { x: 400, y: 220 }, workArea, 'dial', size);
    expect(dragged.width).toBe(diameter);
    const snapped = snapDockBounds(dragged, workArea);
    const placement = createDockPlacement(snapped, workArea, 3);
    expect(getDockBounds(workArea, 'left', 'panel', null, placement).x).toBe(-340);
    expect(getDockBounds(workArea, 'left', 'dial', null, placement, size)).toEqual(snapped);
  });
});
