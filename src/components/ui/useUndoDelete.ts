import { useEffect, useState } from 'react';

export function useUndoDelete<T extends { id: string }>(
  items: T[],
  save: (next: T[]) => Promise<boolean>,
) {
  const [deleted, setDeleted] = useState<{ item: T; index: number } | null>(null);

  useEffect(() => {
    if (!deleted) return;
    const timeout = window.setTimeout(() => setDeleted(null), 10000);
    return () => window.clearTimeout(timeout);
  }, [deleted]);

  async function remove(id: string) {
    const index = items.findIndex(item => item.id === id);
    if (index < 0) return;
    if (await save(items.filter(item => item.id !== id))) {
      setDeleted({ item: items[index], index });
    }
  }

  async function undo() {
    if (!deleted || items.some(item => item.id === deleted.item.id)) return;
    const next = [...items];
    next.splice(deleted.index, 0, deleted.item);
    if (await save(next)) setDeleted(null);
  }

  return { deleted, remove, undo, dismiss: () => setDeleted(null) };
}
