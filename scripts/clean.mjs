import fs from 'node:fs';
import path from 'node:path';

for (const directory of ['dist', 'dist-electron', 'dist-electron-installer']) {
  fs.rmSync(path.resolve(directory), { recursive: true, force: true });
}
