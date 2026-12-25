import type { Size } from '@/lib/image/types';
import { PdfError } from './errors';
import type { PictureJob } from './pictures';
import { shrink } from './samples';

/**
 * JPGs in printing inks: cyan, magenta, yellow and black. Browsers can't save them, and turn them
 * into screen colours when they read them, which wouldn't match the inks around the picture. So
 * PDF.js's decoder reads them here, and they are written the way Adobe's programs do it: cyan,
 * magenta and yellow as brightness and two colour differences, the differences at half the size,
 * as an eye sees them less sharply. Black is kept on its own.
 */

export interface InkPicture extends Size {
  /** Four numbers for each pixel, as they are stored. The PDF says which end is full ink. */
  samples: Uint8Array;
}

/** Loads the first time a file has such a picture: few do, and it is as large as the rest. */
const loadDecoder = () =>
  import('pdfjs-dist/legacy/image_decoders/pdf.image_decoders.mjs').catch(() => {
    throw new PdfError('code-unavailable');
  });

/** The inks of a JPG, or null if it has no four of them or can't be read. */
export async function readInks(data: Uint8Array): Promise<InkPicture | null> {
  const { JpegImage } = await loadDecoder();
  const image = new JpegImage();
  try {
    image.parse(data);
    if (image.numComponents !== 4) return null;
    const { width, height } = image;
    const { buffer } = image.getData({ width, height, isSourcePDF: true });
    return { samples: new Uint8Array(buffer), width, height };
  } catch {
    return null;
  }
}

/** A smaller JPG of a picture in inks, or null if it can't be read. */
export async function shrinkInks(
  { format, data, size, target }: Omit<PictureJob, 'kind'>,
  quality: number,
): Promise<Uint8Array | null> {
  const picture = format === 'jpeg' ? await readInks(data) : { samples: data, ...size };
  if (!picture) return null;
  const same = target.width === picture.width && target.height === picture.height;
  const samples = same ? picture.samples : shrink(picture.samples, 4, picture, target);
  return encodeInks({ samples, ...target }, quality);
}

/** How coarsely each pattern in a block is stored at quality 50, from the JPG standard (K.1, K.2). */
const BRIGHTNESS = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113,
  92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const COLOUR = [
  17,
  18,
  24,
  47,
  99,
  99,
  99,
  99,
  18,
  21,
  26,
  66,
  99,
  99,
  99,
  99,
  24,
  26,
  56,
  99,
  99,
  99,
  99,
  99,
  47,
  66,
  ...Array<number>(38).fill(99),
];

/** The order a block is stored in: along the diagonals, from the coarsest pattern to the finest. */
const ORDER = Array.from({ length: 64 }, (_, i) => i).sort((a, b) => {
  const [rowA, rowB] = [a >> 3, b >> 3];
  const diagonal = rowA + (a & 7);
  return diagonal - rowB - (b & 7) || (diagonal % 2 ? rowA - rowB : rowB - rowA);
});

/** The eight waves a row or column of eight dots is made of. */
const WAVES = Float64Array.from({ length: 64 }, (_, i) => {
  const [wave, dot] = [i >> 3, i & 7];
  return (wave === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * dot + 1) * wave * Math.PI) / 16);
});

/** Each 16 by 16 dots: four blocks of brightness, one for each colour part, four of black. */
const BLOCKS = [0, 0, 0, 0, 1, 2, 3, 3, 3, 3] as const;
const BLACK = 6;
const isColour = (part: number) => part === 1 || part === 2;

/** `quality` is 1 to 100, and means what it does in other programs. */
export function encodeInks(picture: InkPicture, quality: number): Uint8Array<ArrayBuffer> {
  const scale = quality < 50 ? 5000 / quality : 200 - quality * 2;
  const [brightness, colour] = [BRIGHTNESS, COLOUR].map((table) =>
    table.map((step) => Math.min(255, Math.max(1, Math.floor((step * scale + 50) / 100)))),
  ) as [number[], number[]];
  const values = blocksOf(picture, brightness, colour);

  // First count how often each symbol turns up, then give the common ones the short codes.
  const counts = Array.from({ length: 4 }, () => new Uint32Array(256));
  eachSymbol(values, (table, symbol) => counts[table]![symbol]!++);
  const codes = counts.map(shortestCodes);
  const bits = new BitWriter(values.length / 8);
  eachSymbol(values, (table, symbol, extra, length) => {
    const { code, size } = codes[table]!;
    bits.write(code[symbol]!, size[symbol]!);
    if (length > 0) bits.write(extra, length);
  });

  const { width, height } = picture;
  const inOrder = (table: number[]) => ORDER.map((i) => table[i]!);
  const parts = [
    [0xff, 0xd8],
    // Adobe's mark: four inks, of which the first three are stored as brightness and colour.
    segment(0xee, [...'Adobe'].map((c) => c.charCodeAt(0)).concat(0, 100, 0, 0, 0, 0, 2)),
    segment(0xdb, [0, ...inOrder(brightness), 1, ...inOrder(colour)]),
    segment(
      0xc0,
      [8, height >> 8, height & 255, width >> 8, width & 255, 4].concat(
        [1, 0x22, 0],
        [2, 0x11, 1],
        [3, 0x11, 1],
        [4, 0x22, 0],
      ),
    ),
    segment(
      0xc4,
      codes.flatMap(({ lengths, symbols }, i) => [
        ((i & 1) << 4) | (i >> 1),
        ...lengths,
        ...symbols,
      ]),
    ),
    segment(0xda, [4, 1, 0x00, 2, 0x11, 3, 0x11, 4, 0x00, 0, 63, 0]),
    bits.finish(),
    [0xff, 0xd9],
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const segment = (marker: number, body: number[]) => {
  const length = body.length + 2;
  return [0xff, marker, length >> 8, length & 255, ...body];
};

/** The picture as blocks of 64 waves, each rounded to a whole number of its table's steps. */
function blocksOf({ samples, width, height }: InkPicture, brightness: number[], colour: number[]) {
  const [across, down] = [Math.ceil(width / 16), Math.ceil(height / 16)];
  const values = new Int16Array(across * down * BLOCKS.length * 64);
  const dots = new Float64Array(BLOCKS.length * 64);
  let at = 0;
  for (let top = 0; top < down * 16; top += 16)
    for (let left = 0; left < across * 16; left += 16) {
      dots.fill(0);
      for (let y = 0; y < 16; y++) {
        // Past the picture's edge, its last dots go on.
        const row = Math.min(top + y, height - 1) * width;
        for (let x = 0; x < 16; x++) {
          const i = (row + Math.min(left + x, width - 1)) * 4;
          const [r, g, b] = [255 - samples[i]!, 255 - samples[i + 1]!, 255 - samples[i + 2]!];
          const quarter = (y >> 3) * 2 + (x >> 3);
          const dot = (y & 7) * 8 + (x & 7);
          const half = (y >> 1) * 8 + (x >> 1);
          dots[quarter * 64 + dot] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
          dots[4 * 64 + half]! += (0.5 * b - 0.168736 * r - 0.331264 * g) / 4;
          dots[5 * 64 + half]! += (0.5 * r - 0.418688 * g - 0.081312 * b) / 4;
          dots[(BLACK + quarter) * 64 + dot] = samples[i + 3]! - 128;
        }
      }
      for (const [i, part] of BLOCKS.entries()) {
        toWaves(dots, i * 64);
        const steps = isColour(part) ? colour : brightness;
        for (const place of ORDER) values[at++] = Math.round(dots[i * 64 + place]! / steps[place]!);
      }
    }
  return values;
}

const half = new Float64Array(64);

/** Turns a block of dots into the waves they are made of: along the rows, then the columns. */
function toWaves(block: Float64Array, start: number) {
  for (let row = 0; row < 64; row += 8)
    for (let wave = 0; wave < 8; wave++) {
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += block[start + row + i]! * WAVES[wave * 8 + i]!;
      half[row + wave] = sum;
    }
  for (let column = 0; column < 8; column++)
    for (let wave = 0; wave < 8; wave++) {
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += half[i * 8 + column]! * WAVES[wave * 8 + i]!;
      block[start + wave * 8 + column] = sum;
    }
}

/** Skips 16 zeros in a row, and says that a block has only zeros left. */
const SIXTEEN_ZEROS = 0xf0;
const END_OF_BLOCK = 0;

/**
 * The values as the format spells them: a symbol that says how many bits follow (and how many
 * zeros came before), then those bits. Tables 0 and 1 are for brightness and black (a block's
 * average, then the rest), 2 and 3 the same for colour.
 */
function eachSymbol(
  values: Int16Array,
  emit: (table: number, symbol: number, extra: number, length: number) => void,
) {
  const last = [0, 0, 0, 0];
  const spell = (table: number, zeros: number, value: number) => {
    const length = 32 - Math.clz32(Math.abs(value));
    emit(table, (zeros << 4) | length, value < 0 ? value + (1 << length) - 1 : value, length);
  };
  for (let start = 0; start < values.length; start += 64) {
    const part = BLOCKS[(start / 64) % BLOCKS.length]!;
    const table = isColour(part) ? 2 : 0;
    // An average is stored as the difference from the one before.
    spell(table, 0, values[start]! - last[part]!);
    last[part] = values[start]!;
    let zeros = 0;
    for (let i = start + 1; i < start + 64; i++) {
      const value = values[i]!;
      if (value === 0) {
        zeros++;
        continue;
      }
      for (; zeros > 15; zeros -= 16) emit(table + 1, SIXTEEN_ZEROS, 0, 0);
      spell(table + 1, zeros, value);
      zeros = 0;
    }
    if (zeros > 0) emit(table + 1, END_OF_BLOCK, 0, 0);
  }
}

interface Codes {
  /** How many codes there are of each length, 1 to 16, and the symbols they stand for, in order. */
  lengths: number[];
  symbols: number[];
  /** Each symbol's code, and how many bits it has. */
  code: Uint16Array;
  size: Uint8Array;
}

/** Huffman codes for symbols that turn up this often, as the standard makes them (K.2). */
function shortestCodes(counts: Uint32Array): Codes {
  // The format has no use for a code of only ones, so one more symbol, the rarest, takes it.
  const SPARE = 256;
  const depth = new Uint16Array(257);
  let groups = [{ count: 0, members: [SPARE] }];
  counts.forEach((count, symbol) => {
    if (count > 0) groups.push({ count, members: [symbol] });
  });
  const found = groups.flatMap(({ members }) => members);
  while (groups.length > 1) {
    groups.sort((a, b) => a.count - b.count);
    const [a, b, ...rest] = groups;
    const members = [...a!.members, ...b!.members];
    for (const member of members) depth[member]!++;
    groups = [...rest, { count: a!.count + b!.count, members }];
  }

  const lengths = Array<number>(258).fill(0);
  for (const symbol of found) lengths[depth[symbol]!]!++;
  // No code may have more than 16 bits: a pair of longer ones moves up, under a shorter one.
  for (let long = 257; long > 16; long--)
    while (lengths[long]! > 0) {
      let short = long - 2;
      while (lengths[short] === 0) short--;
      lengths[long]! -= 2;
      lengths[long - 1]!++;
      lengths[short + 1]! += 2;
      lengths[short]!--;
    }
  lengths[lengths.findLastIndex((n) => n > 0)]!--;

  const symbols = found
    .filter((symbol) => symbol !== SPARE)
    .sort((a, b) => depth[a]! - depth[b]! || a - b);
  const code = new Uint16Array(256);
  const size = new Uint8Array(256);
  let next = 0;
  let i = 0;
  for (let length = 1; length <= 16; length++) {
    for (let n = 0; n < lengths[length]!; n++) {
      const symbol = symbols[i++]!;
      code[symbol] = next++;
      size[symbol] = length;
    }
    next <<= 1;
  }
  return { lengths: lengths.slice(1, 17), symbols, code, size };
}

class BitWriter {
  private bytes: Uint8Array;
  private length = 0;
  private waiting = 0;
  private count = 0;

  constructor(expected: number) {
    this.bytes = new Uint8Array(Math.max(1024, expected));
  }

  /** Adds the lowest `size` bits of `value`, 16 at most. */
  write(value: number, size: number) {
    this.waiting = (this.waiting << size) | value;
    this.count += size;
    while (this.count >= 8) {
      this.count -= 8;
      this.put((this.waiting >> this.count) & 255);
    }
    this.waiting &= (1 << this.count) - 1;
  }

  finish(): Uint8Array {
    // The last byte is filled up with ones.
    if (this.count > 0) this.write((1 << (8 - this.count)) - 1, 8 - this.count);
    return this.bytes.subarray(0, this.length);
  }

  private put(byte: number) {
    if (this.length + 2 > this.bytes.length) {
      const bigger = new Uint8Array(this.bytes.length * 2);
      bigger.set(this.bytes);
      this.bytes = bigger;
    }
    this.bytes[this.length++] = byte;
    // A byte of only ones would start a marker, unless a zero follows.
    if (byte === 255) this.bytes[this.length++] = 0;
  }
}
