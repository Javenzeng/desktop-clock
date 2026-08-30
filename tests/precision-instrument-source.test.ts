import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const countdownSource = fs.readFileSync(path.join(projectRoot, 'src/components/CountdownView.tsx'), 'utf8');
const alarmSource = fs.readFileSync(path.join(projectRoot, 'src/components/AlarmView.tsx'), 'utf8');
const settingsSource = fs.readFileSync(path.join(projectRoot, 'src/components/SettingsView.tsx'), 'utf8');
const dockSource = fs.readFileSync(path.join(projectRoot, 'src/components/CompactDockView.tsx'), 'utf8');
const cssSource = fs.readFileSync(path.join(projectRoot, 'src/index.css'), 'utf8');

function cssRule(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return cssSource.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] || '';
}

describe('precision instrument feature surfaces', () => {
  it('composes countdown controls as one focused instrument', () => {
    expect(countdownSource).toContain('className="countdown-instrument"');
    expect(countdownSource).toContain('countdown-orbit is-${status}');
    expect(countdownSource).toContain('className="countdown-readout time-display"');
    expect(cssSource).toContain('.countdown-instrument');
    expect(cssSource).toContain('.countdown-orbit::after');
  });

  it('gives alarms a deliberate instrument list and empty state', () => {
    expect(alarmSource).toContain('className="alarm-list"');
    expect(alarmSource).toContain('className="alarm-orbit-empty"');
    expect(alarmSource).toContain("alarm-row${alarm.enabled ? '' : ' is-disabled'}");
    expect(cssSource).toContain('.alarm-orbit-empty');
    expect(cssSource).toContain('.alarm-row.is-disabled');
  });

  it('keeps settings quiet and repeats the orbit motif in the dock', () => {
    expect(settingsSource).not.toContain('liquid-card');
    expect(settingsSource).not.toContain('settings-ambient-note');
    expect(dockSource).toContain('className="compact-local-orbit"');
    expect(cssSource).toContain('.compact-local-orbit::before');
  });

  it('keeps the dock date visible when the panel content is vertically constrained', () => {
    expect(cssRule('.compact-local-card')).not.toContain('flex-shrink: 0');
    expect(cssRule('.compact-local-orbit')).toContain('min-height: 56px');
  });
});
