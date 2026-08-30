import fs from 'node:fs';
import path from 'node:path';
import { pngAlphaCoverage } from './png-visibility.mjs';

function fail(message) {
  console.error(`[build-assets] ${message}`);
  process.exit(1);
}

function dibAlphaCoverage(frame, expectedSize) {
  if (frame.length < 40 || frame.readUInt32LE(0) !== 40) throw new Error('Invalid DIB header');
  const width = frame.readInt32LE(4);
  const doubledHeight = frame.readUInt32LE(8);
  const planes = frame.readUInt16LE(12);
  const bitCount = frame.readUInt16LE(14);
  const compression = frame.readUInt32LE(16);
  if (width !== expectedSize || doubledHeight !== expectedSize * 2 || planes !== 1 || bitCount !== 32 || compression !== 0) {
    throw new Error('Unexpected DIB format');
  }
  const pixelLength = expectedSize * expectedSize * 4;
  if (frame.length < 40 + pixelLength) throw new Error('Truncated DIB pixels');
  let visiblePixels = 0;
  for (let offset = 40 + 3; offset < 40 + pixelLength; offset += 4) {
    if (frame[offset] > 0) visiblePixels += 1;
  }
  return visiblePixels / (expectedSize * expectedSize);
}

const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const buildResources = packageJson.build?.directories?.buildResources || 'build';
const configuredIcon = packageJson.build?.win?.icon || 'icon.ico';
const icoPath = path.resolve(buildResources, configuredIcon);
const pngPath = path.resolve(buildResources, 'icon.png');
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

if (!fs.existsSync(icoPath)) fail(`Missing Windows icon: ${icoPath}`);
if (!fs.existsSync(pngPath)) fail(`Missing runtime icon: ${pngPath}`);

const ico = fs.readFileSync(icoPath);
if (ico.length < 6 || ico.readUInt16LE(0) !== 0 || ico.readUInt16LE(2) !== 1) fail('Invalid ICO header');
const requiredIcoSizes = [16, 20, 24, 32, 40, 48, 64, 256];
const imageCount = ico.readUInt16LE(4);
if (imageCount !== requiredIcoSizes.length) fail(`ICO must contain ${requiredIcoSizes.length} sizes, found ${imageCount}`);
const foundIcoSizes = new Set();
for (let index = 0; index < imageCount; index += 1) {
  const offset = 6 + index * 16;
  if (offset + 16 > ico.length) fail('Truncated ICO directory');
  const width = ico[offset] === 0 ? 256 : ico[offset];
  const height = ico[offset + 1] === 0 ? 256 : ico[offset + 1];
  if (width !== height) fail(`ICO entry is not square: ${width}x${height}`);
  const imageLength = ico.readUInt32LE(offset + 8);
  const imageOffset = ico.readUInt32LE(offset + 12);
  if (imageLength === 0 || imageOffset < 6 + imageCount * 16 || imageOffset + imageLength > ico.length) {
    fail(`ICO entry is outside the file: ${width}x${height}`);
  }
  try {
    const frame = ico.subarray(imageOffset, imageOffset + imageLength);
    const coverage = frame.subarray(0, 8).equals(pngSignature)
      ? pngAlphaCoverage(frame)
      : dibAlphaCoverage(frame, width);
    if (coverage <= 0.45) fail(`ICO entry has insufficient visible pixels: ${width}x${height}`);
  } catch (error) {
    fail(`ICO entry cannot be decoded: ${width}x${height} (${error.message})`);
  }
  foundIcoSizes.add(width);
}
for (const size of requiredIcoSizes) {
  if (!foundIcoSizes.has(size)) fail(`Missing ICO size: ${size}x${size}`);
}

const png = fs.readFileSync(pngPath);
if (png.length < 24 || !png.subarray(0, 8).equals(pngSignature)) fail('Invalid PNG header');
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
if (width < 512 || height < 512) fail(`PNG is too small: ${width}x${height}`);
try {
  const coverage = pngAlphaCoverage(png);
  if (coverage <= 0.45) fail(`PNG has insufficient visible pixels: ${(coverage * 100).toFixed(1)}%`);
} catch (error) {
  fail(`PNG cannot be decoded: ${error.message}`);
}

if (packageJson.build?.win?.signAndEditExecutable !== true) fail('signAndEditExecutable must be true so the EXE icon is embedded');
console.log(`[build-assets] OK: ${imageCount} ICO sizes, PNG ${width}x${height}`);
