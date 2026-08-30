import { stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const requiredFiles = [
  'package.json',
  'package-lock.json',
  'public/favicon.svg',
  'src/App.tsx',
  'src/main.tsx',
  'src/index.css',
  'src/components/ui/LocationPicker.css',
  'src/components/ui/LocationPicker.tsx',
  'src/data/worldLocations.ts',
  'src/components/DockWindow.tsx',
  'src/components/CompactDockView.tsx',
  'electron/main.js',
  'electron/preload.js',
  'electron/services/store.js',
  'electron/services/alarm-scheduler.js',
  'electron/services/countdown-scheduler.js',
  'electron/services/window-layout.js',
  'tests/store.test.js',
  'tests/scheduler-window-routing.test.ts',
  'tests/dock-drag-stability.test.ts',
];

const failures = [];
for (const file of requiredFiles) {
  const fullPath = path.join(ROOT, file);
  try {
    const info = await stat(fullPath);
    if (!info.isFile()) failures.push(`${file}: not a file`);
    else if (info.size === 0) failures.push(`${file}: empty file`);
  } catch (error) {
    failures.push(`${file}: ${error?.code === 'ENOENT' ? 'missing' : error.message}`);
  }
}

if (failures.length) {
  console.error('Source integrity verification failed:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(`Source integrity verified: ${requiredFiles.length} critical files are present and non-empty.`);
