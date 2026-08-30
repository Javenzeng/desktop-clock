import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8')) as {
  scripts: Record<string, string>;
};

describe('Windows installer build configuration', () => {
  it('builds NSIS into a separate installer directory without replacing the portable build', () => {
    const command = packageJson.scripts['electron:build:installer'];

    expect(command).toBeDefined();
    expect(command).toContain('electron-builder --win nsis');
    expect(command).toContain('--config.directories.output=dist-electron-installer');
    expect(command).toContain('--config.win.artifactName=DesktopClock-Setup-${version}.${ext}');
  });
});
