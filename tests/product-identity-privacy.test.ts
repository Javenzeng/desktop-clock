import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
const mainSource = fs.readFileSync(path.join(projectRoot, 'electron/main.js'), 'utf8');
const preloadSource = fs.readFileSync(path.join(projectRoot, 'electron/preload.js'), 'utf8');
const settingsSource = fs.readFileSync(path.join(projectRoot, 'src/components/SettingsView.tsx'), 'utf8');
const projectLinksSource = fs.readFileSync(path.join(projectRoot, 'electron/services/project-links.js'), 'utf8');

function runtimeTextFiles(directory: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      results.push(...runtimeTextFiles(fullPath));
    } else if (/\.(?:js|ts|tsx|css)$/.test(entry.name) && !/\.test\.(?:js|ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('WhenDeck v1.3 product identity and public privacy', () => {
  it('keeps internal continuity identity while exposing the WhenDeck product identity', () => {
    expect(packageJson.name).toBe('times');
    expect(packageJson.version).toBe('1.3.0');
    expect(packageJson.build.appId).toBe('com.j.desktopclock');
    expect(packageJson.build.productName).toBe('WhenDeck');
    expect(packageJson.build.win.executableName).toBe('WhenDeck');
    expect(packageJson.build.win.artifactName).toBe('WhenDeck-${version}.${ext}');
  });

  it('uses WhenDeck on user-visible Electron window and tray surfaces', () => {
    expect(mainSource).toContain("appName: 'WhenDeck'");
    expect(mainSource).toContain('title: `WhenDeck · v${app.getVersion()}`');
    expect(mainSource).toContain('title: `WhenDeck Dock · v${app.getVersion()}`');
    expect(mainSource).not.toContain('Desktop Clock · J');
    expect(mainSource).not.toContain('Desktop Clock Dock · J');
  });

  it('removes personal-email contact behavior from current runtime/product source', () => {
    const sources = [path.join(projectRoot, 'electron'), path.join(projectRoot, 'src')]
      .flatMap(runtimeTextFiles)
      .map(file => fs.readFileSync(file, 'utf8'))
      .join('\n');

    expect(sources).not.toMatch(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    expect(sources).not.toContain('mailto:');
    expect(sources).not.toContain('copyDeveloperEmail');
    expect(sources).not.toContain('contactDeveloper');
    expect(sources).not.toContain('DEVELOPER_EMAIL');
    expect(settingsSource).not.toContain('Developer: J');
  });

  it('exposes only fixed project-controlled GitHub destinations', () => {
    expect(projectLinksSource).toContain("https://github.com/Javenzeng/desktop-clock'");
    expect(projectLinksSource).toContain("https://github.com/Javenzeng/desktop-clock/issues/new/choose'");
    expect(preloadSource).toContain("openProjectHome: () => ipcRenderer.invoke('app-open-project-home')");
    expect(preloadSource).toContain("openFeedback: () => ipcRenderer.invoke('app-open-feedback')");
  });
});
