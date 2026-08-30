import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const mainSource = fs.readFileSync(path.join(projectRoot, 'electron/main.js'), 'utf8');

function startupBlock() {
  const start = mainSource.indexOf('app.whenReady().then(() => {');
  const end = mainSource.indexOf("screen.on('display-metrics-changed'", start);
  if (start < 0 || end < 0) throw new Error('Unable to locate Electron startup block');
  return mainSource.slice(start, end);
}

describe('startup window lifecycle', () => {
  it('creates only the window selected by startup mode', () => {
    const source = startupBlock();

    expect(source).not.toContain('createMainWindow();');
    expect(source).not.toContain('createDockWindow();');
    expect(source).toContain("if (startupMode === 'dock') enterDockMode();");
    expect(source).toContain('else openMainWindow(pendingMainTab);');
  });
});
