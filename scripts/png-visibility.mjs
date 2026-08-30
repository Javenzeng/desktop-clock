import fs from 'node:fs';
import zlib from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function paethPredictor(left, above, upperLeft) {
  const prediction = left + above - upperLeft;
  const leftDistance = Math.abs(prediction - left);
  const aboveDistance = Math.abs(prediction - above);
  const upperLeftDistance = Math.abs(prediction - upperLeft);
  if (leftDistance <= aboveDistance && leftDistance <= upperLeftDistance) return left;
  if (aboveDistance <= upperLeftDistance) return above;
  return upperLeft;
}

export function pngAlphaCoverage(png) {
  if (png.length < 33 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('Invalid PNG signature');

  let cursor = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = -1;
  let interlace = -1;
  const idat = [];
  while (cursor + 12 <= png.length) {
    const length = png.readUInt32BE(cursor);
    const type = png.toString('ascii', cursor + 4, cursor + 8);
    const dataStart = cursor + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > png.length) throw new Error('Truncated PNG chunk');
    if (type === 'IHDR') {
      width = png.readUInt32BE(dataStart);
      height = png.readUInt32BE(dataStart + 4);
      bitDepth = png[dataStart + 8];
      colorType = png[dataStart + 9];
      interlace = png[dataStart + 12];
    } else if (type === 'IDAT') {
      idat.push(png.subarray(dataStart, dataEnd));
    }
    cursor = dataEnd + 4;
    if (type === 'IEND') break;
  }

  if (!width || !height || bitDepth !== 8 || interlace !== 0) throw new Error('Unsupported PNG format');
  const channels = colorType === 6 ? 4 : colorType === 4 ? 2 : colorType === 2 ? 3 : 0;
  if (!channels) throw new Error(`Unsupported PNG color type: ${colorType}`);
  if (colorType === 2) return 1;

  const inflated = zlib.inflateSync(Buffer.concat(idat));
  const rowLength = width * channels;
  const expectedLength = height * (rowLength + 1);
  if (inflated.length !== expectedLength) throw new Error('Unexpected PNG scanline length');

  let visiblePixels = 0;
  let inputOffset = 0;
  let previous = Buffer.alloc(rowLength);
  for (let rowIndex = 0; rowIndex < height; rowIndex += 1) {
    const filter = inflated[inputOffset];
    inputOffset += 1;
    const current = Buffer.alloc(rowLength);
    for (let byteIndex = 0; byteIndex < rowLength; byteIndex += 1) {
      const raw = inflated[inputOffset + byteIndex];
      const left = byteIndex >= channels ? current[byteIndex - channels] : 0;
      const above = previous[byteIndex];
      const upperLeft = byteIndex >= channels ? previous[byteIndex - channels] : 0;
      const predictor = filter === 0 ? 0
        : filter === 1 ? left
          : filter === 2 ? above
            : filter === 3 ? Math.floor((left + above) / 2)
              : filter === 4 ? paethPredictor(left, above, upperLeft)
                : Number.NaN;
      if (!Number.isFinite(predictor)) throw new Error(`Unsupported PNG filter: ${filter}`);
      current[byteIndex] = (raw + predictor) & 0xff;
    }
    const alphaOffset = colorType === 6 ? 3 : 1;
    for (let pixelOffset = alphaOffset; pixelOffset < rowLength; pixelOffset += channels) {
      if (current[pixelOffset] > 0) visiblePixels += 1;
    }
    inputOffset += rowLength;
    previous = current;
  }
  return visiblePixels / (width * height);
}

export function readPngAlphaCoverage(filePath) {
  return pngAlphaCoverage(fs.readFileSync(filePath));
}
