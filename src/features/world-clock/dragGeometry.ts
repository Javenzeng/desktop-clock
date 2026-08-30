export interface DragRowGeometry {
  id: string;
  top: number;
  height: number;
}

export function getDragOverlayTop(pointerY: number, pointerOffsetY: number) {
  return pointerY - pointerOffsetY;
}

export function getInsertionBeforeId(
  rows: readonly DragRowGeometry[],
  activeId: string,
  pointerY: number,
) {
  const beforeRow = rows.find(row => row.id !== activeId && pointerY < row.top + row.height / 2);
  return beforeRow?.id || null;
}

export function hasOrderChanged(previousIds: readonly string[], nextIds: readonly string[]) {
  return previousIds.length !== nextIds.length
    || previousIds.some((id, index) => id !== nextIds[index]);
}
