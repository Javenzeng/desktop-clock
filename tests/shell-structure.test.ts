import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const appSource = fs.readFileSync(path.join(projectRoot, 'src/App.tsx'), 'utf8');
const cssSource = fs.readFileSync(path.join(projectRoot, 'src/index.css'), 'utf8');

function cssRule(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return cssSource.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] || '';
}

describe('main shell structure', () => {
  it('places the sidebar toggle in a footer after navigation', () => {
    const settingsIndex = appSource.indexOf("activeTab === 'settings'");
    const footerIndex = appSource.indexOf('className="sidebar-footer"');
    const footerSource = appSource.slice(footerIndex, footerIndex + 900);

    expect(footerIndex).toBeGreaterThan(settingsIndex);
    expect(footerSource).toContain('className="sidebar-toggle"');
    expect(cssRule('.sidebar-footer')).toContain('margin-top: auto');
  });

  it('draws the separator below the native titlebar overlay', () => {
    expect(cssRule('.title-bar')).not.toContain('border-bottom');
    expect(cssRule('.app-workspace')).toContain('border-top: 1px solid var(--color-border)');
  });

  it('centers the title icon and label on the same visual axis', () => {
    expect(cssRule('.title-bar-left')).toContain('align-items: center');
    expect(cssRule('.title-bar-left')).not.toContain('align-items: baseline');
  });

  it('uses the precision instrument visual contract', () => {
    expect(cssSource).toContain('--orbit-color:');
    expect(cssRule('.time-display')).toContain("'Bahnschrift'");
    expect(cssSource).not.toContain('.nav-item.active::before');
    expect(appSource).toContain('aria-current');
    expect(appSource).not.toContain('className="app-title-meta"');
  });

  it('automatically reduces the sidebar footprint in narrow windows', () => {
    expect(cssSource).toContain('@media (max-width: 680px)');
    expect(cssSource).toContain('.sidebar:not(.collapsed) .nav-label');
    expect(cssSource).toContain('.sidebar-footer');
  });

  it('centers Settings inside the content workspace at a bounded readable width', () => {
    expect(cssRule('.settings-layout')).toContain('width: min(840px, 100%)');
    expect(cssRule('.settings-layout')).toContain('margin-inline: auto');
  });

});
