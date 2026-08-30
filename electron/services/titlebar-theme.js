const TITLE_BAR_OVERLAYS = Object.freeze({
  light: Object.freeze({
    color: '#F9F7FF',
    symbolColor: '#1B1B23',
    height: 48,
  }),
  dark: Object.freeze({
    color: '#111219',
    symbolColor: '#E7E7F1',
    height: 48,
  }),
});

export function getTitleBarOverlay(theme) {
  return TITLE_BAR_OVERLAYS[theme] || null;
}

