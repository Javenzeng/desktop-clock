export interface PointerPosition {
  x: number;
  y: number;
}

export type SortMove = 'up' | 'down' | 'first' | 'last';

export function didCrossDragThreshold(
  start: PointerPosition,
  current: PointerPosition,
  threshold = 5,
) {
  return Math.hypot(current.x - start.x, current.y - start.y) > threshold;
}

export function moveActiveId(
  ids: readonly string[],
  activeId: string,
  move: SortMove,
) {
  const currentIndex = ids.indexOf(activeId);
  if (currentIndex < 0) return [...ids];

  const lastIndex = ids.length - 1;
  const targetIndex = move === 'first'
    ? 0
    : move === 'last'
      ? lastIndex
      : move === 'up'
        ? Math.max(0, currentIndex - 1)
        : Math.min(lastIndex, currentIndex + 1);
  if (targetIndex === currentIndex) return [...ids];

  const next = [...ids];
  next.splice(currentIndex, 1);
  next.splice(targetIndex, 0, activeId);
  return next;
}

export function getBeforeId(ids: readonly string[], activeId: string) {
  const index = ids.indexOf(activeId);
  if (index < 0 || index === ids.length - 1) return null;
  return ids[index + 1];
}
