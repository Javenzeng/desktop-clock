import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const mainSource = fs.readFileSync(path.join(projectRoot, 'electron/main.js'), 'utf8');
const dockSource = fs.readFileSync(path.join(projectRoot, 'src/components/DockWindow.tsx'), 'utf8');
const compactSource = fs.readFileSync(path.join(projectRoot, 'src/components/CompactDockView.tsx'), 'utf8');
const cssSource = fs.readFileSync(path.join(projectRoot, 'src/index.css'), 'utf8');

describe('dock drag size stability', () => {
  it('routes both Dial and expanded Panel movement through the controlled drag IPC', () => {
    expect(dockSource).toContain('onPointerDown={beginPointerDrag}');
    expect(dockSource).toContain('finishPointerDrag(event, expandNow)');
    expect(dockSource).toContain('onDragPointerDown={beginPointerDrag}');
    expect(dockSource).toContain('onDragPointerMove={movePointerDrag}');
    expect(compactSource).toContain('onPointerDown={onDragPointerDown}');
    expect(compactSource).toContain('onPointerMove={onDragPointerMove}');
    expect(compactSource).not.toContain('compact-drag-handle drag');
    expect(cssSource).not.toMatch(/\.compact-drag-handle\s*\{[^}]*-webkit-app-region:\s*drag;/s);
    expect(mainSource).toContain("ipcMain.handle('dock-drag-start'");
  });

  it('moves the Dock with explicit stable dimensions instead of setPosition', () => {
    expect(mainSource).not.toContain('dockWindow.setPosition(');
    expect(mainSource).toContain('width: dockDragState.startBounds.width');
    expect(mainSource).toContain('height: dockDragState.startBounds.height');
    expect(mainSource).toContain('dockWindow.setBounds({');
  });

  it('normalizes persisted Dock bounds to the canonical mode size', () => {
    expect(mainSource).toContain('getDockSize,');
    expect(mainSource).toContain('const expectedSize = getDockSize(display.workArea, dockVisualMode);');
    expect(mainSource).toContain('width: expectedSize.width');
    expect(mainSource).toContain('height: expectedSize.height');
    expect(mainSource).toContain('const snapped = snapDockBounds(normalized, display.workArea);');
  });

  it('disables the Windows thick frame and rejects manual resize attempts', () => {
    expect(mainSource).toContain("...(process.platform === 'win32' ? { thickFrame: false } : {}),");
    expect(mainSource).toContain("win.on('will-resize', event => event.preventDefault());");
    expect(mainSource).not.toContain("win.on('will-move'");
    expect(mainSource).not.toContain('dockManualMovePending');
  });
});
