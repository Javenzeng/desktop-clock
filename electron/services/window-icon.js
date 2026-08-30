export function getWindowIconExtension(platform) {
  return platform === 'win32' ? 'ico' : 'png';
}

export function getWindowsTaskbarDetails({
  platform,
  appId,
  appName,
  runtimeIconPath,
  executablePath,
  portableExecutableFile,
}) {
  if (platform !== 'win32') return null;
  const launchExecutable = portableExecutableFile || executablePath;
  return {
    appId,
    appIconPath: portableExecutableFile || runtimeIconPath,
    appIconIndex: 0,
    relaunchCommand: launchExecutable,
    relaunchDisplayName: appName,
  };
}
