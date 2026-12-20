import {inflateSync} from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readChunk(buffer, offset) {
  const length = buffer.readUInt32BE(offset);
  const type = buffer.toString('ascii', offset + 4, offset + 8);
  const data = buffer.subarray(offset + 8, offset + 8 + length);
  return {length, type, data, next: offset + 12 + length};
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodePng(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error('png required');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let color = 0;
  const idat = [];
  while (offset < buffer.length) {
    const chunk = readChunk(buffer, offset);
    if (chunk.type === 'IHDR') {
      width = chunk.data.readUInt32BE(0);
      height = chunk.data.readUInt32BE(4);
      depth = chunk.data[8];
      color = chunk.data[9];
      if (chunk.data[10] !== 0 || chunk.data[11] !== 0 || chunk.data[12] !== 0) {
        throw new Error('unsupported png encoding');
      }
    } else if (chunk.type === 'IDAT') {
      idat.push(chunk.data);
    } else if (chunk.type === 'IEND') {
      break;
    }
    offset = chunk.next;
  }
  if (!width || !height || depth !== 8 || ![2, 6].includes(color)) {
    throw new Error('unsupported png format');
  }
  const bpp = color === 6 ? 4 : 3;
  const inflated = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const pixels = Buffer.alloc(width * height * 4);
  let src = 0;
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = inflated[src++];
    const row = Buffer.from(inflated.subarray(src, src + stride));
    src += stride;
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? row[i - bpp] : 0;
      const up = prev[i];
      const upLeft = i >= bpp ? prev[i - bpp] : 0;
      if (filter === 1) row[i] = (row[i] + left) & 255;
      else if (filter === 2) row[i] = (row[i] + up) & 255;
      else if (filter === 3) row[i] = (row[i] + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) row[i] = (row[i] + paeth(left, up, upLeft)) & 255;
      else if (filter !== 0) throw new Error('unsupported png filter');
    }
    for (let x = 0; x < width; x++) {
      const dest = (y * width + x) * 4;
      const from = x * bpp;
      pixels[dest] = row[from];
      pixels[dest + 1] = row[from + 1];
      pixels[dest + 2] = row[from + 2];
      pixels[dest + 3] = bpp === 4 ? row[from + 3] : 255;
    }
    prev = row;
  }
  return {width, height, pixels};
}

export function comparePng(expected, observed, {channelThreshold = 12, maxRatio = 0.001} = {}) {
  const a = decodePng(expected);
  const b = decodePng(observed);
  if (a.width !== b.width || a.height !== b.height) {
    return {accepted: false, reason: 'size-mismatch', ratio: 1, changed: a.width * a.height};
  }
  let changed = 0;
  const total = a.width * a.height;
  const diff = Buffer.alloc(total * 4);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const delta = Math.abs(a.pixels[o] - b.pixels[o])
      + Math.abs(a.pixels[o + 1] - b.pixels[o + 1])
      + Math.abs(a.pixels[o + 2] - b.pixels[o + 2]);
    if (delta > channelThreshold) {
      changed++;
      diff[o] = 255;
      diff[o + 1] = 0;
      diff[o + 2] = 80;
      diff[o + 3] = 255;
    } else {
      diff[o] = a.pixels[o];
      diff[o + 1] = a.pixels[o + 1];
      diff[o + 2] = a.pixels[o + 2];
      diff[o + 3] = 80;
    }
  }
  const ratio = changed / total;
  return {
    accepted: ratio <= maxRatio,
    reason: ratio <= maxRatio ? 'within-tolerance' : 'reviewable-diff',
    ratio,
    changed,
    width: a.width,
    height: a.height,
    diff
  };
}
