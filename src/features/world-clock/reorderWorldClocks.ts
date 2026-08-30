export function reorderById<T extends { id: string }>(
  items: readonly T[],
  activeId: string,
  beforeId: string | null,
): T[] | null {
  const activeIndex = items.findIndex(item => item.id === activeId);
  if (activeIndex < 0) return null;

  if (beforeId !== null && !items.some(item => item.id === beforeId)) return null;
  if (beforeId === activeId) return [...items];

  const next = items.filter(item => item.id !== activeId);
  const activeItem = items[activeIndex];
  if (beforeId === null) {
    next.push(activeItem);
    return next;
  }

  const targetIndex = next.findIndex(item => item.id === beforeId);
  next.splice(targetIndex, 0, activeItem);
  return next;
}
