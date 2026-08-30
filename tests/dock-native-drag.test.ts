import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const mainSource = fs.readFileSync(path.join(projectRoot, 'electron/main.js'), 'utf8');
const dockSource = fs.readFileSync(path.join(projectRoot, 'src/components/DockWindow.tsx'), 'utf8');
const compactSource = fs.readFileSync(path.join(projectRoot, 'src/components/CompactDockView.tsx'), 'utf8');
const cssSource = fs.readFileSync(path.join(projectRoot, 'src/index.css'), 'utf8');

describe('dock native panel dragging', () => {
  it('uses a native Electron drag region for the expanded panel handle', () => {
    expect(compactSource).toContain('className="compact-dock-view"');
    expect(compactSource).not.toContain('className="compact-dock-view no-drag"');
    expect(compactSource).toContain('className="compact-drag-handle drag"');
    expect(compactSource).toContain('className="compact-toolbar-actions no-drag"');
    expect(compactSource).not.toContain('dragHandleProps');
    expect(cssSource).toContain('.compact-drag-handle {');
    expect(cssSource).toContain('-webkit-app-region: drag;');
    expect(cssSource).toContain('-webkit-app-region: no-drag;');
  });

  it('keeps dial click-vs-drag arbitration isolated to the dial renderer', () => {
    expect(dockSource).toContain('onPointerDown={beginPointerDrag}');
    expect(dockSource).toContain('finishPointerDrag(event, expandNow)');
    expect(dockSource).not.toContain('dragHandleProps=');
    expect(mainSource).toContain("ipcMain.handle('dock-drag-start'");
  });

  it('persists native manual DockWindow moves in the main process', () => {
    expect(mainSource).toContain("win.on('will-move', () => {");
    expect(mainSource).toContain('dockManualMovePending = true;');
    expect(mainSource).toContain("win.on('moved', () => {");
    expect(mainSource).toContain('persistDockPlacement(win.getBounds());');
  });
});
