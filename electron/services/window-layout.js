import DIAL_SIZES from './dial-sizes.json' with { type: 'json' };

export const DIAL_SIZE = DIAL_SIZES.standard;
export const PANEL_WIDTH = 340;
export const PANEL_HEIGHT = 520;
export const DOCK_MARGIN = 12;
export const DOCK_SNAP_THRESHOLD = 20;
export const FULL_MIN_WIDTH = 720;
export const FULL_MIN_HEIGHT = 560;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function getDockSize(workArea, mode, dialSize = 'standard', panelHeight = PANEL_HEIGHT) {
  return {
    width: mode === 'panel' ? Math.min(PANEL_WIDTH, workArea.width - (DOCK_MARGIN * 2)) : DIAL_SIZES[dialSize],
    height: mode === 'panel' ? Math.min(panelHeight, PANEL_HEIGHT, workArea.height - (DOCK_MARGIN * 2)) : DIAL_SIZES[dialSize],
  };
}

function isValidPlacement(placement) {
  return placement
    && typeof placement.displayId === 'string'
    && Number.isFinite(placement.xRatio)
    && placement.xRatio >= 0
    && placement.xRatio <= 1
    && Number.isFinite(placement.yRatio)
    && placement.yRatio >= 0
    && placement.yRatio <= 1;
}

export function getDockBounds(workArea, side, mode, currentBounds = null, placement = null, dialSize = 'standard', panelHeight) {
  const { width, height } = getDockSize(workArea, mode, dialSize, panelHeight);

  if (isValidPlacement(placement)) {
    const availableWidth = Math.max(0, workArea.width - width);
    const availableHeight = Math.max(0, workArea.height - height);
    return {
      x: Math.round(workArea.x + (availableWidth * placement.xRatio)),
      y: Math.round(workArea.y + (availableHeight * placement.yRatio)),
      width: Math.round(width),
      height: Math.round(height),
    };
  }

  const x = side === 'left'
    ? workArea.x + DOCK_MARGIN
    : workArea.x + workArea.width - width - DOCK_MARGIN;
  const defaultCenterY = workArea.y + (workArea.height / 2);
  const currentCenterY = currentBounds
    ? currentBounds.y + (currentBounds.height / 2)
    : defaultCenterY;
  const y = clamp(
    Math.round(currentCenterY - (height / 2)),
    workArea.y + DOCK_MARGIN,
    workArea.y + workArea.height - height - DOCK_MARGIN,
  );
  return { x: Math.round(x), y, width: Math.round(width), height: Math.round(height) };
}

// Always derive dimensions from the display and selected mode. Windows can round
// getBounds() at fractional scale, so a previously read size is unsuitable here.
export function getDockDragBounds(origin, startCursor, cursor, workArea, mode, dialSize, panelHeight) {
  return {
    x: Math.round(origin.x + cursor.x - startCursor.x),
    y: Math.round(origin.y + cursor.y - startCursor.y),
    ...getDockSize(workArea, mode, dialSize, panelHeight),
  };
}

export function snapDockBounds(bounds, workArea, threshold = DOCK_SNAP_THRESHOLD) {
  const maxX = workArea.x + workArea.width - bounds.width;
  const maxY = workArea.y + workArea.height - bounds.height;
  let x = clamp(bounds.x, workArea.x, maxX);
  let y = clamp(bounds.y, workArea.y, maxY);

  if (Math.abs(x - workArea.x) <= threshold) x = workArea.x;
  else if (Math.abs(x - maxX) <= threshold) x = maxX;

  if (Math.abs(y - workArea.y) <= threshold) y = workArea.y;
  else if (Math.abs(y - maxY) <= threshold) y = maxY;

  return { x: Math.round(x), y: Math.round(y), width: bounds.width, height: bounds.height };
}

export function createDockPlacement(bounds, workArea, displayId) {
  const availableWidth = Math.max(1, workArea.width - bounds.width);
  const availableHeight = Math.max(1, workArea.height - bounds.height);
  return {
    displayId: String(displayId),
    xRatio: clamp((bounds.x - workArea.x) / availableWidth, 0, 1),
    yRatio: clamp((bounds.y - workArea.y) / availableHeight, 0, 1),
  };
}

export function keepBoundsVisible(bounds, workArea) {
  const width = Math.min(Math.max(FULL_MIN_WIDTH, bounds.width), workArea.width);
  const height = Math.min(Math.max(FULL_MIN_HEIGHT, bounds.height), workArea.height);
  return {
    x: clamp(bounds.x, workArea.x, workArea.x + workArea.width - width),
    y: clamp(bounds.y, workArea.y, workArea.y + workArea.height - height),
    width,
    height,
  };
}
