// Development experiment for Amber Ledger. Only canonical, 2 s, 48 kHz
// stereo PCM16 WAVs are accepted. This is deliberately not a library decoder.
const rate = 48000;
const frames = rate * 2;
const overlap = rate / 2;
const hop = rate / 20;
const header = 44;
export const sourceBytes = header + frames * 4;

function decode(source: ArrayBuffer) {
  const v = new DataView(source);
  if (source.byteLength !== sourceBytes ||
      v.getUint32(0) !== 0x52494646 || v.getUint32(4, true) !== sourceBytes - 8 ||
      v.getUint32(8) !== 0x57415645 || v.getUint32(12) !== 0x666d7420 ||
      v.getUint32(16, true) !== 16 || v.getUint16(20, true) !== 1 ||
      v.getUint16(22, true) !== 2 || v.getUint32(24, true) !== rate ||
      v.getUint32(28, true) !== rate * 4 || v.getUint16(32, true) !== 4 ||
      v.getUint16(34, true) !== 16 || v.getUint32(36) !== 0x64617461 ||
      v.getUint32(40, true) !== frames * 4) {
    throw new Error("Invalid probe WAV");
  }
  return v;
}

export type Levels = { left: number; right: number; peak: number };
function timeline(pcm: DataView) {
  const windows: Levels[] = [];
  for (let offset = header; offset < pcm.byteLength; offset += hop * 4) {
    let left = 0, right = 0, peak = 0;
    for (let i = offset; i < offset + hop * 4; i += 4) {
      const l = pcm.getInt16(i, true) / 32768;
      const r = pcm.getInt16(i + 2, true) / 32768;
      left += l * l;
      right += r * r;
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
    }
    windows.push({ left: Math.sqrt(left / hop), right: Math.sqrt(right / hop), peak });
  }
  return windows;
}

export function levelAt(windows: Levels[] | undefined, seconds: number) {
  return windows?.[Math.floor(seconds * rate / hop)];
}

export function prepareAlbum(opening: ArrayBuffer, closing: ArrayBuffer) {
  const a = decode(opening);
  const b = decode(closing);
  const length = header + (2 * frames - overlap) * 4;
  function output() {
    const bytes = new Uint8Array(length);
    bytes.set(new Uint8Array(opening, 0, header));
    const view = new DataView(bytes.buffer);
    view.setUint32(4, length - 8, true);
    view.setUint32(40, length - header, true);
    return view;
  }
  const bypass = output();
  const eq = output();
  const low = [0, 0];
  const pole = 1 - Math.exp(-2 * Math.PI * 400 / rate);
  for (let i = 0; i < 2 * frames - overlap; i++) {
    const j = i - (frames - overlap);
    const angle = Math.max(0, Math.min(1, j / (overlap - 1))) * Math.PI / 2;
    const gainA = Math.cos(angle), gainB = Math.sin(angle);
    for (let ch = 0; ch < 2; ch++) {
      const at = header + i * 4 + ch * 2;
      const x = i < frames ? a.getInt16(at, true) : 0;
      const y = j >= 0 ? b.getInt16(header + j * 4 + ch * 2, true) : 0;
      if (Math.max(Math.abs(x), Math.abs(y)) > 4096) throw new Error("Unsafe fixture level");
      const mix = x * gainA + y * gainB;
      // +6.02 dB low shelf with matching preamp attenuation. One state per channel.
      low[ch] += pole * (mix - low[ch]);
      bypass.setInt16(at, Math.round(mix), true);
      eq.setInt16(at, Math.round((mix + low[ch]) / 2), true);
    }
  }
  return {
    streams: [timeline(a), timeline(b)],
    bypass: { wav: new Uint8Array(bypass.buffer), levels: timeline(bypass) },
    eq: { wav: new Uint8Array(eq.buffer), levels: timeline(eq) },
  };
}
