import { describe, expect, it } from 'vitest';
import { reorderById } from '../src/features/world-clock/reorderWorldClocks';

const items = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
  { id: 'c', label: 'C' },
];

describe('reorderById', () => {
  it('moves an item before another item without mutating the source', () => {
    const result = reorderById(items, 'c', 'a');

    expect(result?.map(item => item.id)).toEqual(['c', 'a', 'b']);
    expect(items.map(item => item.id)).toEqual(['a', 'b', 'c']);
    expect(result?.[0]).toBe(items[2]);
  });

  it('moves an item to the end when beforeId is null', () => {
    expect(reorderById(items, 'a', null)?.map(item => item.id)).toEqual(['b', 'c', 'a']);
  });

  it('returns a fresh unchanged array for a no-op move', () => {
    const result = reorderById(items, 'b', 'c');

    expect(result).toEqual(items);
    expect(result).not.toBe(items);
  });

  it('rejects an unknown active item', () => {
    expect(reorderById(items, 'missing', 'a')).toBeNull();
  });

  it('rejects an unknown target item', () => {
    expect(reorderById(items, 'a', 'missing')).toBeNull();
  });
});
