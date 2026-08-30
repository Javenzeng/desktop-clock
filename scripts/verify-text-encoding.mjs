import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const UTF8_BOM = Buffer.from([0xef, 0xbb, 0xbf]);
const ROOT_FILES = [
  'package.json',
  'package-lock.json',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  '.oxlintrc.json',
];

const SOURCE_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.css', '.html',
  '.json', '.md', '.txt', '.bat', '.svg',
]);

const SCAN_DIRS = ['electron', 'src', 'tests', 'scripts', 'public', 'docs'];

async function collectFiles(directory) {
  const files = [];
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return files;
    throw error;
  }

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(fullPath));
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }
  return files;
}

const candidates = [
  ...ROOT_FILES.map(file => path.join(ROOT, file)),
  ...(await Promise.all(SCAN_DIRS.map(dir => collectFiles(path.join(ROOT, dir))))).flat(),
];

const bomFiles = [];
const invalidUtf8Files = [];
const decoder = new TextDecoder('utf-8', { fatal: true });

for (const file of candidates) {
  let bytes;
  try {
    bytes = await readFile(file);
  } catch (error) {
    if (error?.code === 'ENOENT') continue;
    throw error;
  }

  if (bytes.subarray(0, 3).equals(UTF8_BOM)) {
    bomFiles.push(path.relative(ROOT, file));
  }

  try {
    decoder.decode(bytes);
  } catch {
    invalidUtf8Files.push(path.relative(ROOT, file));
  }
}

if (bomFiles.length || invalidUtf8Files.length) {
  if (bomFiles.length) {
    console.error('UTF-8 BOM is not allowed in project text files:');
    for (const file of bomFiles) console.error(`  - ${file}`);
  }
  if (invalidUtf8Files.length) {
    console.error('Files are not valid UTF-8:');
    for (const file of invalidUtf8Files) console.error(`  - ${file}`);
  }
  process.exit(1);
}

console.log(`Text encoding verified: ${candidates.length} files are UTF-8 without BOM.`);
