import { describe, expect, it } from 'vitest';
import {
  didCrossDragThreshold,
  getBeforeId,
  moveActiveId,
} from '../src/features/world-clock/sortableState';
import {
  getDragOverlayTop,
  getInsertionBeforeId,
  hasOrderChanged,
} from '../src/features/world-clock/dragGeometry';

describe('world-clock sortable state helpers', () => {
  it('starts dragging only after the pointer crosses the movement threshold', () => {
    expect(didCrossDragThreshold({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(false);
    expect(didCrossDragThreshold({ x: 10, y: 10 }, { x: 16, y: 10 })).toBe(true);
  });

  it('moves the active id one position with arrow commands', () => {
    expect(moveActiveId(['a', 'b', 'c'], 'b', 'up')).toEqual(['b', 'a', 'c']);
    expect(moveActiveId(['a', 'b', 'c'], 'b', 'down')).toEqual(['a', 'c', 'b']);
  });

  it('moves the active id to either boundary', () => {
    expect(moveActiveId(['a', 'b', 'c'], 'b', 'first')).toEqual(['b', 'a', 'c']);
    expect(moveActiveId(['a', 'b', 'c'], 'b', 'last')).toEqual(['a', 'c', 'b']);
  });

  it('leaves the order unchanged at a boundary or for an unknown id', () => {
    expect(moveActiveId(['a', 'b', 'c'], 'a', 'up')).toEqual(['a', 'b', 'c']);
    expect(moveActiveId(['a', 'b', 'c'], 'missing', 'down')).toEqual(['a', 'b', 'c']);
  });

  it('converts a preview order to a stable beforeId intent', () => {
    expect(getBeforeId(['c', 'a', 'b'], 'c')).toBe('a');
    expect(getBeforeId(['a', 'b', 'c'], 'c')).toBeNull();
    expect(getBeforeId(['a', 'b', 'c'], 'missing')).toBeNull();
  });
});

describe('world-clock pointer drag geometry', () => {
  it('keeps the grabbed point under the pointer', () => {
    expect(getDragOverlayTop(260, 36)).toBe(224);
  });

  it('finds an insertion target while ignoring the active placeholder', () => {
    const rows = [
      { id: 'a', top: 100, height: 80 },
      { id: 'b', top: 190, height: 80 },
      { id: 'c', top: 280, height: 80 },
    ];
    expect(getInsertionBeforeId(rows, 'b', 130)).toBe('a');
    expect(getInsertionBeforeId(rows, 'b', 245)).toBe('c');
    expect(getInsertionBeforeId(rows, 'b', 380)).toBeNull();
  });

  it('rejects equivalent preview orders', () => {
    expect(hasOrderChanged(['a', 'b'], ['a', 'b'])).toBe(false);
    expect(hasOrderChanged(['a', 'b'], ['b', 'a'])).toBe(true);
  });
});
