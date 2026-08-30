import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const mainSource = fs.readFileSync(path.join(projectRoot, 'electron/main.js'), 'utf8');
const alarmSource = fs.readFileSync(path.join(projectRoot, 'electron/services/alarm-scheduler.js'), 'utf8');
const countdownSource = fs.readFileSync(path.join(projectRoot, 'electron/services/countdown-scheduler.js'), 'utf8');

describe('scheduler window routing', () => {
  it('keeps BrowserWindow lifecycle out of scheduler services', () => {
    expect(alarmSource).not.toContain('BrowserWindow');
    expect(countdownSource).not.toContain('BrowserWindow');
    expect(alarmSource).toContain("handlers.onNotificationClick('alarm')");
    expect(countdownSource).toContain("handlers.onNotificationClick('countdown')");
  });

  it('routes notification clicks and trigger broadcasts through main', () => {
    expect(mainSource).toContain('initCountdownScheduler({');
    expect(mainSource).toContain("onNotificationClick: tab => openMainWindow(tab)");
    expect(mainSource).toContain("onTriggered: () => broadcast('countdown-triggered')");
    expect(mainSource).toContain('startScheduler({');
    expect(mainSource).toContain("onTriggered: alarm => broadcast('alarm-triggered', alarm)");
    expect(mainSource).toContain("ipcMain.handle('alarms-get-next'");
  });

  it('only reschedules alarms when alarm data changes', () => {
    const storeSetBlock = mainSource.slice(
      mainSource.indexOf("ipcMain.handle('store-set'"),
      mainSource.indexOf("ipcMain.handle('store-patch'"),
    );
    const storePatchBlock = mainSource.slice(
      mainSource.indexOf("ipcMain.handle('store-patch'"),
      mainSource.indexOf("ipcMain.handle('alarms-get-next'"),
    );
    expect(storeSetBlock).toContain("if (key === 'alarms') scheduleNext();");
    expect(storeSetBlock).not.toContain("key === 'settings') scheduleNext");
    expect(storePatchBlock).not.toContain('scheduleNext()');
  });
});
