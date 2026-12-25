import type { Size } from '@/lib/image/types';

/** Pictures as plain numbers: a byte for each colour of each pixel, row by row. */

/** How far each new pixel reaches over the old ones, in one direction. */
function reach(from: number, to: number) {
  const scale = from / to;
  // For each old pixel: the new one it starts in, and how much of it belongs there.
  const home = new Uint32Array(from);
  const share = new Float32Array(from);
  for (let i = 0; i < from; i++) {
    const place = Math.min(to - 1, Math.floor(i / scale));
    home[i] = place;
    share[i] = place === to - 1 ? 1 : Math.min(1, (place + 1) * scale - i);
  }
  return { home, share };
}

/** A smaller copy, in which each pixel is the average of the area it covers. */
export function shrink(samples: Uint8Array, parts: number, from: Size, to: Size): Uint8Array {
  const across = reach(from.width, to.width);
  const down = reach(from.height, to.height);
  const area = (from.width / to.width) * (from.height / to.height);
  const width = to.width * parts;
  const out = new Uint8Array(width * to.height);
  const row = new Float32Array(width);
  // The new row being added up, and what already belongs to the one after it.
  let [sum, next] = [new Float32Array(width), new Float32Array(width)];
  for (let y = 0, i = 0; y < from.height; y++) {
    row.fill(0);
    for (let x = 0; x < from.width; x++) {
      const place = across.home[x]! * parts;
      const share = across.share[x]!;
      for (let part = 0; part < parts; part++, i++) {
        const value = samples[i]!;
        row[place + part]! += value * share;
        if (share < 1) row[place + parts + part]! += value * (1 - share);
      }
    }
    const share = down.share[y]!;
    for (let x = 0; x < width; x++) {
      sum[x]! += row[x]! * share;
      next[x]! += row[x]! * (1 - share);
    }
    const place = down.home[y]!;
    if (y === from.height - 1 || down.home[y + 1] !== place) {
      for (let x = 0; x < width; x++) out[place * width + x] = Math.round(sum[x]! / area);
      [sum, next] = [next, sum];
      next.fill(0);
    }
  }
  return out;
}

/** A 24-bit BMP of a grey (1) or colour (3) picture: the plainest file every browser reads. */
export function bmpFrom(samples: Uint8Array, parts: 1 | 3, { width, height }: Size) {
  const HEADER = 54;
  const row = Math.ceil((width * 3) / 4) * 4;
  const out = new Uint8Array(HEADER + row * height);
  const view = new DataView(out.buffer);
  out.set([0x42, 0x4d]);
  view.setUint32(2, out.length, true);
  view.setUint32(10, HEADER, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, row * height, true);
  let i = 0;
  for (let y = height - 1; y >= 0; y--) {
    let at = HEADER + y * row;
    for (let x = 0; x < width; x++, i += parts, at += 3) {
      out[at] = samples[parts === 3 ? i + 2 : i]!;
      out[at + 1] = samples[parts === 3 ? i + 1 : i]!;
      out[at + 2] = samples[i]!;
    }
  }
  return out;
}
