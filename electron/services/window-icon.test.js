import { describe, expect, it } from 'vitest';
import { getWindowsTaskbarDetails, getWindowIconExtension } from './window-icon.js';

describe('getWindowIconExtension', () => {
  it('uses the multi-size ICO for Windows windows and taskbar grouping', () => {
    expect(getWindowIconExtension('win32')).toBe('ico');
  });

  it('keeps PNG for non-Windows runtime windows', () => {
    expect(getWindowIconExtension('darwin')).toBe('png');
    expect(getWindowIconExtension('linux')).toBe('png');
  });
});

describe('getWindowsTaskbarDetails', () => {
  it('uses the outer portable executable for the taskbar icon and relaunch command', () => {
    expect(getWindowsTaskbarDetails({
      platform: 'win32',
      appId: 'com.j.desktopclock',
      appName: 'WhenDeck',
      runtimeIconPath: 'C:\\Temp\\resources\\icon.ico',
      executablePath: 'C:\\Temp\\portable-runtime\\WhenDeck.exe',
      portableExecutableFile: 'D:\\Apps\\WhenDeck-1.3.0.exe',
    })).toEqual({
      appId: 'com.j.desktopclock',
      appIconPath: 'D:\\Apps\\WhenDeck-1.3.0.exe',
      appIconIndex: 0,
      relaunchCommand: 'D:\\Apps\\WhenDeck-1.3.0.exe',
      relaunchDisplayName: 'WhenDeck',
    });
  });

  it('falls back to the runtime ICO and executable outside a portable build', () => {
    expect(getWindowsTaskbarDetails({
      platform: 'win32',
      appId: 'com.j.desktopclock',
      appName: 'WhenDeck',
      runtimeIconPath: 'D:\\Project\\build\\icon.ico',
      executablePath: 'D:\\Project\\node_modules\\electron\\electron.exe',
    })).toEqual({
      appId: 'com.j.desktopclock',
      appIconPath: 'D:\\Project\\build\\icon.ico',
      appIconIndex: 0,
      relaunchCommand: 'D:\\Project\\node_modules\\electron\\electron.exe',
      relaunchDisplayName: 'WhenDeck',
    });
  });

  it('does not produce Windows taskbar details on other platforms', () => {
    expect(getWindowsTaskbarDetails({ platform: 'darwin' })).toBeNull();
  });
});
