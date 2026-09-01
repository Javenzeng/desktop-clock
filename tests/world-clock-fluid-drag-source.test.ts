import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const listSource = fs.readFileSync('src/components/world-clock/WorldClockSortableList.tsx', 'utf8');
const cardSource = fs.readFileSync('src/components/world-clock/WorldClockCard.tsx', 'utf8');
const cssSource = fs.readFileSync('src/index.css', 'utf8');

describe('world-clock fluid pointer drag source', () => {
  it('coalesces pointer movement into animation frames', () => {
    expect(listSource).toContain('requestAnimationFrame');
    expect(listSource).toContain('latestClientY');
    expect(listSource).toContain('queuePointerFrame');
  });

  it('finishes pointer drags from window-level events after rows move', () => {
    expect(listSource).toContain("window.addEventListener('pointermove'");
    expect(listSource).toContain("window.addEventListener('pointerup'");
    expect(listSource).toContain("window.addEventListener('pointercancel'");
  });

  it('renders a stable placeholder and a fixed drag overlay', () => {
    expect(cardSource).toContain('world-clock-placeholder');
    expect(listSource).toContain('world-clock-drag-overlay');
    expect(cssSource).toMatch(/\.world-clock-drag-overlay\s*\{[^}]*position:\s*fixed/s);
  });

  it('keeps the pointer-capturing card mounted while it acts as the placeholder', () => {
    expect(cardSource).toContain('placeholder: boolean');
    expect(listSource).toContain('placeholder={!overlay && activeId === clock.id && pointerDragging}');
    expect(listSource).not.toMatch(/className="world-clock-placeholder"[\s\S]*data-clock-id/);
  });

  it('keeps persistence in the pointer-finish path', () => {
    const pointerMoveBody = listSource.slice(
      listSource.indexOf('const handlePointerMove ='),
      listSource.indexOf('const handleKeyboardMove'),
    );
    expect(pointerMoveBody).not.toContain('onReorder(');
    expect(listSource.slice(listSource.indexOf('const finishPointer'))).toContain('onReorder(');
  });

  it('animates displaced rows with FLIP while respecting reduced motion', () => {
    expect(listSource).toContain('.animate(');
    expect(listSource).toContain("window.matchMedia('(prefers-reduced-motion: reduce)').matches");
  });
});
