import { describe, expect, it } from 'vitest';
import {
  DIAL_SIZE,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  createDockPlacement,
  getDockBounds,
  keepBoundsVisible,
  snapDockBounds,
} from './window-layout.js';

const workArea = { x: 0, y: 0, width: 1920, height: 1040 };

describe('window layout', () => {
  it('places a dial on either default side and centers it vertically', () => {
    expect(getDockBounds(workArea, 'left', 'dial')).toEqual({
      x: 12,
      y: 461,
      width: DIAL_SIZE,
      height: DIAL_SIZE,
    });
    expect(getDockBounds(workArea, 'right', 'dial').x).toBe(1920 - DIAL_SIZE - 12);
  });

  it('restores a freely dragged position proportionally for each dock shape', () => {
    const placement = { displayId: '7', xRatio: 0.25, yRatio: 0.75 };
    const dial = getDockBounds(workArea, 'right', 'dial', null, placement);
    const panel = getDockBounds(workArea, 'right', 'panel', null, placement);
    expect(dial.x).toBe(Math.round((workArea.width - DIAL_SIZE) * 0.25));
    expect(dial.y).toBe(Math.round((workArea.height - DIAL_SIZE) * 0.75));
    expect(panel.x).toBe(Math.round((workArea.width - PANEL_WIDTH) * 0.25));
    expect(panel.y).toBe(Math.round((workArea.height - PANEL_HEIGHT) * 0.75));
  });

  it('fits panel content at the saved bottom edge and caps taller content to the display', () => {
    const placement = { displayId: '7', xRatio: 1, yRatio: 1 };
    const panel = getDockBounds(workArea, 'right', 'panel', null, placement, 'standard', 248);
    expect(panel).toMatchObject({ y: workArea.height - 248, height: 248 });
    const shortArea = { ...workArea, height: 410 };
    const short = getDockBounds(shortArea, 'right', 'panel', null, placement, 'large', 640);
    expect(short).toMatchObject({ y: 24, height: 386 });
  });

  it('snaps close edges without forcing a floating position to an edge', () => {
    expect(snapDockBounds({ x: 11, y: 10, width: 118, height: 118 }, workArea)).toEqual({
      x: 0,
      y: 0,
      width: 118,
      height: 118,
    });
    expect(snapDockBounds({ x: 400, y: 300, width: 118, height: 118 }, workArea)).toEqual({
      x: 400,
      y: 300,
      width: 118,
      height: 118,
    });
  });

  it('round-trips a saved dock placement', () => {
    const bounds = { x: 600, y: 350, width: PANEL_WIDTH, height: PANEL_HEIGHT };
    const placement = createDockPlacement(bounds, workArea, 42);
    expect(placement.displayId).toBe('42');
    expect(getDockBounds(workArea, 'right', 'panel', null, placement)).toEqual(bounds);
  });

  it('keeps restored full bounds visible', () => {
    expect(keepBoundsVisible({ x: 1800, y: 1000, width: 800, height: 700 }, workArea)).toEqual({
      x: 1120,
      y: 340,
      width: 800,
      height: 700,
    });
  });

});
