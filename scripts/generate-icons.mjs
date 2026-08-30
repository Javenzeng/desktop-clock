import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, nativeImage } from 'electron';

app.disableHardwareAcceleration();

const ICON_SIZES = [16, 20, 24, 32, 40, 48, 64, 256];
const projectRoot = path.resolve(import.meta.dirname, '..');
const svgPath = path.join(projectRoot, 'build', 'icon.svg');
const pngPath = path.join(projectRoot, 'build', 'icon.png');
const icoPath = path.join(projectRoot, 'build', 'icon.ico');
const faviconPath = path.join(projectRoot, 'public', 'favicon.svg');

function createBmpIconFrame(image, size) {
  const bitmap = image.toBitmap({ scaleFactor: 1 });
  const pixelRowLength = size * 4;
  if (bitmap.length !== pixelRowLength * size) {
    throw new Error(`Unexpected ${size}px bitmap length: ${bitmap.length}`);
  }

  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeUInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  header.writeUInt32LE(bitmap.length, 20);

  const pixels = Buffer.alloc(bitmap.length);
  const maskRowLength = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRowLength * size);
  for (let sourceY = 0; sourceY < size; sourceY += 1) {
    const targetY = size - sourceY - 1;
    bitmap.copy(pixels, targetY * pixelRowLength, sourceY * pixelRowLength, (sourceY + 1) * pixelRowLength);
    for (let x = 0; x < size; x += 1) {
      if (bitmap[sourceY * pixelRowLength + x * 4 + 3] === 0) {
        mask[targetY * maskRowLength + Math.floor(x / 8)] |= 1 << (7 - (x % 8));
      }
    }
  }
  return Buffer.concat([header, pixels, mask]);
}

function createIco(images) {
  const frames = images.map(({ size, image }) => ({ size, data: createBmpIconFrame(image, size) }));
  const headerSize = 6 + frames.length * 16;
  let imageOffset = headerSize;
  const directory = Buffer.alloc(headerSize);
  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(frames.length, 4);
  frames.forEach(({ size, data }, index) => {
    const offset = 6 + index * 16;
    directory[offset] = size === 256 ? 0 : size;
    directory[offset + 1] = size === 256 ? 0 : size;
    directory[offset + 2] = 0;
    directory[offset + 3] = 0;
    directory.writeUInt16LE(1, offset + 4);
    directory.writeUInt16LE(32, offset + 6);
    directory.writeUInt32LE(data.length, offset + 8);
    directory.writeUInt32LE(imageOffset, offset + 12);
    imageOffset += data.length;
  });
  return Buffer.concat([directory, ...frames.map(frame => frame.data)]);
}

async function rasterizeMaster() {
  const svg = fs.readFileSync(svgPath, 'utf8');
  fs.writeFileSync(faviconPath, svg);
  const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  const html = `<!doctype html><style>html,body{margin:0;width:512px;height:512px;background:transparent;overflow:hidden}img{display:block;width:512px;height:512px}</style><img src="${svgUrl}">`;
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
  });
  console.log('[icons] Loading SVG renderer');
  await win.loadURL(`data:text/html;base64,${Buffer.from(html).toString('base64')}`);
  console.log('[icons] Decoding SVG');
  await win.webContents.executeJavaScript("document.querySelector('img').decode()", true);
  await win.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))', true);
  console.log('[icons] Capturing 512px master');
  const captured = await win.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  const capturedSize = captured.getSize();
  if (captured.isEmpty() || capturedSize.width < 512 || capturedSize.width !== capturedSize.height) {
    throw new Error(`Icon capture returned ${capturedSize.width}x${capturedSize.height}`);
  }
  const normalizedCapture = capturedSize.width === 512
    ? captured
    : captured.resize({ width: 512, height: 512, quality: 'best' });
  console.log('[icons] Encoding PNG and ICO frames');
  win.destroy();
  const master = nativeImage.createFromBuffer(normalizedCapture.toPNG(), { scaleFactor: 1 });
  fs.writeFileSync(pngPath, master.toPNG());
  const frames = ICON_SIZES.map(size => ({
    size,
    image: master.resize({ width: size, height: size, quality: 'best' }),
  }));
  fs.writeFileSync(icoPath, createIco(frames));
  console.log(`[icons] Generated centered J assets: PNG 512x512, ICO ${ICON_SIZES.join('/')}px`);
}

app.whenReady()
  .then(rasterizeMaster)
  .then(() => app.quit())
  .catch(error => {
    console.error('[icons] Generation failed', error);
    app.exit(1);
  });
