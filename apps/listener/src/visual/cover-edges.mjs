// This module accepts decoded RGBA bytes only; it never loads artwork itself.
export const FALLBACK_COLOR = Object.freeze([128, 128, 128]);
const sides = ['top', 'right', 'bottom', 'left'];
const validImage = image => image && Number.isSafeInteger(image.width) && image.width > 0 &&
  Number.isSafeInteger(image.height) && image.height > 0 &&
  Number.isSafeInteger(image.width * image.height * 4) &&
  (image.data instanceof Uint8Array || image.data instanceof Uint8ClampedArray) &&
  image.data.length === image.width * image.height * 4;

export function sampleCoverEdges(image) {
  const valid = validImage(image);
  const result = {};
  for (const side of sides) {
    const horizontal = side === 'top' || side === 'bottom';
    const length = valid ? (horizontal ? image.width : image.height) : 0;
    const start = length > 2 ? 1 : 0;
    const end = length > 2 ? length - 1 : length;
    let r = 0, g = 0, b = 0, count = 0;
    for (let i = start; i < end; i++) {
      const x = horizontal ? i : side === 'left' ? 0 : image.width - 1;
      const y = horizontal ? side === 'top' ? 0 : image.height - 1 : i;
      const offset = (y * image.width + x) * 4;
      if (image.data[offset + 3] === 0) continue;
      r += image.data[offset]; g += image.data[offset + 1]; b += image.data[offset + 2]; count++;
    }
    result[side] = count ? Object.freeze([Math.round(r / count), Math.round(g / count), Math.round(b / count)]) : FALLBACK_COLOR;
  }
  return Object.freeze(result);
}

export function createCoverEdgeCache({maxEntries = 32, sample = sampleCoverEdges} = {}) {
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1) throw new RangeError('maxEntries must be a positive integer');
  const entries = new Map();
  return Object.freeze({
    get(revision, image) {
      if (typeof revision !== 'string' || !revision.trim()) throw new TypeError('Artwork revision must be a nonempty string');
      if (entries.has(revision)) {
        const colors = entries.get(revision);
        entries.delete(revision); entries.set(revision, colors);
        return colors;
      }
      const colors = sample(image);
      if (validImage(image)) {
        entries.set(revision, colors);
        if (entries.size > maxEntries) entries.delete(entries.keys().next().value);
      }
      return colors;
    },
  });
}
