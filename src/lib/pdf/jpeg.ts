import { joinBytes } from '@/lib/files/bytes';

/** A JPG as a PDF can hold it: the file's own picture data, never decoded or squeezed again. */
export interface JpegImage {
  /** What a decoder needs, without camera details, notes, or anything after the picture. */
  data: Uint8Array;
  width: number;
  height: number;
  /** 1 for grey, 3 for colour, 4 for ink. */
  components: 1 | 3 | 4;
  /** Adobe's programs store ink the other way round, and mark the file. */
  reversed: boolean;
  /** Red, green and blue as they are, where decoders expect brightness and two colour differences. */
  plainRgb: boolean;
  /** The ICC colour profile, if the file has a whole one. */
  profile: Uint8Array | null;
}

const START = 0xd8;
const END = 0xd9;
const SCAN = 0xda;
const NOTE = 0xfe;
const APP0 = 0xe0;
const APP2 = 0xe2;
const APP14 = 0xee;
const APP15 = 0xef;

const text = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const isRestart = (marker: number) => marker >= 0xd0 && marker <= 0xd7;

/** Where the compressed data that starts at `from` stops: at the next real marker. */
function endOfScan(bytes: Uint8Array, from: number): number {
  let i = bytes.indexOf(0xff, from);
  while (i !== -1 && i + 1 < bytes.length) {
    const next = bytes[i + 1]!;
    if (next === 0xff) i++;
    else if (next === 0 || isRestart(next)) i = bytes.indexOf(0xff, i + 2);
    else return i;
  }
  return bytes.length;
}

/** The profile comes in numbered pieces, as one segment holds 64 KB at most. */
function joinProfile(pieces: ReadonlyMap<number, Uint8Array>, count: number): Uint8Array | null {
  const all = Array.from({ length: count }, (_, i) => pieces.get(i + 1));
  if (count === 0 || all.some((piece) => !piece)) return null;
  return joinBytes(all as Uint8Array[]);
}

/** Null if it isn't a JPG, holds no picture, or is of a kind that PDF readers don't open. */
export function readJpeg(bytes: Uint8Array): JpegImage | null {
  if (bytes[0] !== 0xff || bytes[1] !== START) return null;
  const parts = [bytes.subarray(0, 2)];
  const profile = { pieces: new Map<number, Uint8Array>(), count: 0 };
  let frame: Pick<JpegImage, 'width' | 'height'> & { ids: string } = {
    width: 0,
    height: 0,
    ids: '',
  };
  let scans = 0;
  let adobe: number | undefined;

  let i = bytes.indexOf(0xff, 2);
  while (i !== -1 && i + 4 <= bytes.length) {
    const marker = bytes[i + 1]!;
    if (marker === END) break;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker <= 0x01 || marker === START || isRestart(marker)) {
      i = bytes.indexOf(0xff, i + 2);
      continue;
    }
    const body = i + 4;
    const end = i + 2 + ((bytes[i + 2]! << 8) | bytes[i + 3]!);
    if (end < body || end > bytes.length) break;
    const segment = bytes.subarray(i, end);

    if (marker === SCAN) {
      const stop = endOfScan(bytes, end);
      parts.push(bytes.subarray(i, stop));
      scans++;
      i = stop;
      continue;
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      // PDF readers open baseline and progressive JPGs of 8 bits a colour.
      if (marker > 0xc2 || segment[4] !== 8) return null;
      frame = {
        height: (segment[5]! << 8) | segment[6]!,
        width: (segment[7]! << 8) | segment[8]!,
        ids: Array.from({ length: segment[9]! }, (_, n) =>
          String.fromCharCode(segment[10 + n * 3] ?? 0),
        ).join(''),
      };
      parts.push(segment);
    } else if (marker === APP0 && text(bytes, body, 5) === 'JFIF\0' && segment.length >= 18) {
      // Without the small picture it may hold, which can show what was cropped away.
      const plain = segment.slice(0, 18);
      plain.set([0, 16], 2);
      plain.set([0, 0], 16);
      parts.push(plain);
    } else if (marker === APP14 && text(bytes, body, 5) === 'Adobe') {
      adobe = segment[15];
      parts.push(segment);
    } else if (marker === APP2 && text(bytes, body, 12) === 'ICC_PROFILE\0') {
      profile.count = segment[17]!;
      profile.pieces.set(segment[16]!, bytes.subarray(body + 14, end));
    } else if (marker < APP0 || (marker > APP15 && marker !== NOTE)) {
      parts.push(segment);
    }
    i = bytes.indexOf(0xff, end);
  }

  const { width, height, ids } = frame;
  const components = ids.length;
  if (scans === 0 || width === 0 || height === 0) return null;
  if (components !== 1 && components !== 3 && components !== 4) return null;
  parts.push(Uint8Array.of(0xff, END));
  return {
    data: joinBytes(parts),
    width,
    height,
    components,
    reversed: components === 4 && adobe !== undefined,
    plainRgb: adobe === undefined && ids === 'RGB',
    profile: joinProfile(profile.pieces, profile.count),
  };
}
