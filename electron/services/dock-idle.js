export function nearestEdge(b, area, threshold = Infinity) {
  const distances = [
    ['left', b.x - area.x], ['right', area.x + area.width - b.x - b.width],
    ['top', b.y - area.y], ['bottom', area.y + area.height - b.y - b.height],
  ];
  const [edge, distance] = distances.sort((a, b) => a[1] - b[1])[0];
  return distance <= threshold ? edge : undefined;
}

export function handleBounds(b, area, edge) {
  const vertical = edge === 'left' || edge === 'right';
  // Windows enforces a minimum window size. Clip the input region inside a
  // square entirely on this display so even shared edges stay on one screen.
  const width = 44;
  const height = 44;
  return {
    width, height,
    x: vertical ? area.x + (edge === 'left' ? 0 : area.width - width) : Math.round(b.x + (b.width - width) / 2),
    y: vertical ? Math.round(b.y + (b.height - height) / 2) : area.y + (edge === 'top' ? 0 : area.height - height),
  };
}

export function handleRegion(edge) {
  const vertical = edge === 'left' || edge === 'right';
  return [{ x: edge === 'right' ? 36 : 0, y: edge === 'bottom' ? 36 : 0,
    width: vertical ? 8 : 44, height: vertical ? 44 : 8 }];
}

export function idleDelay(mode, settings, attached) {
  if (mode === 'panel' && !settings.panelPinned) return 10000;
  if (mode === 'dial' && settings.autoHideDock && attached) return 30000;
  return 0;
}

// Leave the two DIP around the painted circle for antialiasing at fractional DPI.
export function dialRegion(size) {
  const r = size / 2;
  return Array.from({ length: size }, (_, y) => {
    const x = Math.floor(r - Math.sqrt(r * r - (y + 0.5 - r) ** 2));
    return { x, y, width: size - 2 * x, height: 1 };
  });
}
