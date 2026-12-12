// One subscription per renderer. Chromium visibility alone misses some native hides.
const changes = new EventTarget();
let nativeVisible = true;
let hidden = document.hidden;

function update() {
  const next = !nativeVisible || document.hidden;
  if (next === hidden) return;
  hidden = next;
  document.documentElement.classList.toggle('window-hidden', hidden);
  changes.dispatchEvent(new Event('change'));
}

document.addEventListener('visibilitychange', update);
const unsubscribe = window.desktop?.window.onVisible(visible => {
  nativeVisible = visible;
  update();
});
window.addEventListener('unload', () => {
  document.removeEventListener('visibilitychange', update);
  unsubscribe?.();
}, { once: true });

export const windowHidden = () => hidden;
export function watchVisibility(callback: () => void) {
  changes.addEventListener('change', callback);
  return () => changes.removeEventListener('change', callback);
}
