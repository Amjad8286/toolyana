import type { ImageInfo, InputFormat } from './types';

/**
 * Reads what a file is from its first bytes, never from its name or reported MIME type: the
 * format, the stored size, EXIF orientation and GPS, and whether it is animated. Pure, so it runs
 * in tests, workers and the page alike.
 */

/** How many leading bytes `readImageInfo` wants: enough to pass the EXIF and ICC segments. */
export const SNIFF_BYTES = 512 * 1024;

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'heim',
  'heis',
  'hevc',
  'hevx',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

const ascii = (b: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...b.subarray(start, start + length));

const startsWith = (b: Uint8Array, sig: readonly number[], at = 0) =>
  b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

function view(b: Uint8Array) {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

/** The brands in an ISO-BMFF `ftyp` box, or null if the file doesn't start with one. */
function ftypBrands(b: Uint8Array): string[] | null {
  if (b.length < 16 || ascii(b, 4, 4) !== 'ftyp') return null;
  const size = Math.min(view(b).getUint32(0), b.length);
  const brands = [ascii(b, 8, 4)];
  for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(b, i, 4));
  return brands;
}

function isSvg(b: Uint8Array): boolean {
  let s = new TextDecoder('utf-8', { fatal: false })
    .decode(b.subarray(0, 4096))
    .replace(/^\uFEFF/, '');
  // Skip the XML declaration, comments, doctype and processing instructions before the root.
  for (;;) {
    s = s.trimStart();
    const m = /^(<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>)/i.exec(s);
    if (!m) break;
    s = s.slice(m[0].length);
  }
  return /^<svg[\s>/]/.test(s);
}

export function detectFormat(b: Uint8Array): InputFormat | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (b.length >= 6 && /^GIF8[79]a$/.test(ascii(b, 0, 6))) return 'gif';
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
  if (b.length >= 18 && b[0] === 0x42 && b[1] === 0x4d) {
    const dib = view(b).getUint32(14, true);
    if ([12, 40, 52, 56, 64, 108, 124].includes(dib)) return 'bmp';
  }
  const brands = ftypBrands(b);
  if (brands) {
    if (brands.includes('avif') || brands.includes('avis')) return 'avif';
    if (brands.some((brand) => HEIC_BRANDS.has(brand))) return 'heic';
    return null;
  }
  return isSvg(b) ? 'svg' : null;
}

interface Exif {
  orientation: number;
  hasGps: boolean;
}

/** Orientation and GPS presence from a TIFF block (the body of an EXIF segment or chunk). */
function readTiff(b: Uint8Array, start: number, end: number): Exif | null {
  if (start + 8 > end) return null;
  const order = ascii(b, start, 2);
  if (order !== 'II' && order !== 'MM') return null;
  const le = order === 'II';
  const v = view(b);
  if (v.getUint16(start + 2, le) !== 42) return null;
  const ifd = start + v.getUint32(start + 4, le);
  if (ifd + 2 > end) return null;
  const count = v.getUint16(ifd, le);
  let orientation = 1;
  let hasGps = false;
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > end) break;
    const tag = v.getUint16(entry, le);
    if (tag === 0x0112) {
      const value = v.getUint16(entry + 8, le);
      if (value >= 1 && value <= 8) orientation = value;
    } else if (tag === 0x8825) {
      const gpsIfd = start + v.getUint32(entry + 8, le);
      hasGps = gpsIfd + 2 <= end && v.getUint16(gpsIfd, le) > 0;
    }
  }
  return { orientation, hasGps };
}

/** EXIF chunks written by some tools start with "Exif\0\0" before the TIFF block. */
function readExifPayload(b: Uint8Array, start: number, end: number): Exif | null {
  const skip = end - start >= 6 && ascii(b, start, 4) === 'Exif' ? 6 : 0;
  return readTiff(b, start + skip, end);
}

type Header = Partial<Pick<ImageInfo, 'width' | 'height'>> &
  Partial<Exif> & {
    animated?: boolean;
    hasExif?: boolean;
    /** How long the file must be to hold the data its header lists. */
    dataEnd?: number;
  };

function readJpeg(b: Uint8Array): Header {
  const v = view(b);
  const out: Header = {};
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return out;
    const marker = b[i + 1]!;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return out;
    const length = v.getUint16(i + 2);
    const body = i + 4;
    const end = Math.min(i + 2 + length, b.length);
    if (marker === 0xe1 && !out.hasExif && end - body >= 6 && ascii(b, body, 6) === 'Exif\0\0') {
      const exif = readTiff(b, body + 6, end);
      if (exif) Object.assign(out, exif, { hasExif: true });
    }
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof && body + 5 <= b.length) {
      out.height = v.getUint16(body + 1);
      out.width = v.getUint16(body + 3);
      return out;
    }
    i += 2 + length;
  }
  return out;
}

function readPng(b: Uint8Array): Header {
  const v = view(b);
  const out: Header = { animated: false };
  if (b.length >= 24 && ascii(b, 12, 4) === 'IHDR') {
    out.width = v.getUint32(16);
    out.height = v.getUint32(20);
  }
  let i = 8;
  while (i + 8 <= b.length) {
    const length = v.getUint32(i);
    const type = ascii(b, i + 4, 4);
    if (type === 'IDAT' || type === 'IEND') break;
    if (type === 'acTL') out.animated = true;
    if (type === 'eXIf') {
      const exif = readExifPayload(b, i + 8, Math.min(i + 8 + length, b.length));
      if (exif) Object.assign(out, exif, { hasExif: true });
    }
    i += 12 + length;
  }
  return out;
}

function readGif(b: Uint8Array): Header {
  const v = view(b);
  const out: Header = {
    width: v.getUint16(6, true),
    height: v.getUint16(8, true),
    animated: false,
  };
  let i = 13;
  const flags = b[10]!;
  if (flags & 0x80) i += 3 * 2 ** ((flags & 7) + 1);
  let frames = 0;
  let loops = false;
  const skipSubBlocks = () => {
    while (i < b.length && b[i] !== 0) i += b[i]! + 1;
    i++;
  };
  while (i < b.length) {
    const block = b[i]!;
    if (block === 0x3b) break;
    if (block === 0x21) {
      if (b[i + 1] === 0xff && i + 14 <= b.length && ascii(b, i + 3, 11) === 'NETSCAPE2.0')
        loops = true;
      i += 2;
      skipSubBlocks();
    } else if (block === 0x2c) {
      frames++;
      if (frames > 1) break;
      const local = b[i + 9] ?? 0;
      i += 10;
      if (local & 0x80) i += 3 * 2 ** ((local & 7) + 1);
      i++; // LZW minimum code size
      skipSubBlocks();
    } else {
      break;
    }
  }
  out.animated = frames > 1 || loops;
  return out;
}

function readWebp(b: Uint8Array): Header {
  const v = view(b);
  const out: Header = { animated: false };
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const size = v.getUint32(i + 4, true);
    const data = i + 8;
    if (type === 'VP8X' && data + 10 <= b.length) {
      out.animated = (b[data]! & 0x02) !== 0;
      out.width = (b[data + 4]! | (b[data + 5]! << 8) | (b[data + 6]! << 16)) + 1;
      out.height = (b[data + 7]! | (b[data + 8]! << 8) | (b[data + 9]! << 16)) + 1;
    } else if (type === 'VP8 ' && out.width === undefined && data + 10 <= b.length) {
      out.width = v.getUint16(data + 6, true) & 0x3fff;
      out.height = v.getUint16(data + 8, true) & 0x3fff;
    } else if (type === 'VP8L' && out.width === undefined && data + 5 <= b.length) {
      const bits = v.getUint32(data + 1, true);
      out.width = (bits & 0x3fff) + 1;
      out.height = ((bits >>> 14) & 0x3fff) + 1;
    } else if (type === 'ANIM') {
      out.animated = true;
    } else if (type === 'EXIF') {
      const exif = readExifPayload(b, data, Math.min(data + size, b.length));
      if (exif) Object.assign(out, exif, { hasExif: true });
    }
    i = data + size + (size % 2);
  }
  return out;
}

function readBmp(b: Uint8Array): Header {
  const v = view(b);
  if (v.getUint32(14, true) === 12)
    return { width: v.getUint16(18, true), height: v.getUint16(20, true) };
  return { width: Math.abs(v.getInt32(18, true)), height: Math.abs(v.getInt32(22, true)) };
}

/** Where an item's bytes are, from the `iloc` box: the first extent of a file-offset item. */
interface Location {
  offset: number;
  length: number;
}

/** Reads an unsigned integer of 0, 4 or 8 bytes, as `iloc` sizes its fields. */
function sized(v: DataView, at: number, bytes: number): number {
  if (bytes === 4) return v.getUint32(at);
  if (bytes === 8) return Number(v.getBigUint64(at));
  return 0;
}

/**
 * Item locations from an `iloc` box body (after the full-box header), and where the last item
 * stored in the file ends.
 */
function readIloc(b: Uint8Array, start: number, end: number, version: number) {
  const v = view(b);
  const found = new Map<number, Location>();
  let dataEnd = 0;
  const offsetSize = b[start]! >> 4;
  const lengthSize = b[start]! & 15;
  const baseSize = b[start + 1]! >> 4;
  const indexSize = version >= 1 ? b[start + 1]! & 15 : 0;
  let i = start + 2;
  const count = version < 2 ? v.getUint16(i) : v.getUint32(i);
  i += version < 2 ? 2 : 4;
  for (let n = 0; n < count && i < end; n++) {
    const id = version < 2 ? v.getUint16(i) : v.getUint32(i);
    i += version < 2 ? 2 : 4;
    const method = version >= 1 ? v.getUint16(i) & 15 : 0;
    if (version >= 1) i += 2;
    const inThisFile = method === 0 && v.getUint16(i) === 0; // data_reference_index 0
    i += 2;
    const base = sized(v, i, baseSize);
    i += baseSize;
    const extents = v.getUint16(i);
    i += 2;
    for (let e = 0; e < extents; e++) {
      i += indexSize;
      const offset = sized(v, i, offsetSize);
      const length = sized(v, i + offsetSize, lengthSize);
      i += offsetSize + lengthSize;
      if (i > end) return { locations: found, dataEnd };
      // Only items stored in the file itself; `idat` ones live in the header, and are rare.
      if (!inThisFile) continue;
      if (e === 0) found.set(id, { offset: base + offset, length });
      dataEnd = Math.max(dataEnd, base + offset + length);
    }
  }
  return { locations: found, dataEnd };
}

/**
 * AVIF and HEIC: the largest `ispe` (the full image, not a tile or thumbnail), turned by `irot`,
 * and the Exif item, found through `iinf` and `iloc`. EXIF orientation is ignored: HEIF decoders
 * turn the image by `irot` themselves.
 */
function readHeif(b: Uint8Array): Header {
  const v = view(b);
  const brands = ftypBrands(b) ?? [];
  let best: { width: number; height: number } | undefined;
  let quarterTurns = 0;
  let exifItem: number | undefined;
  let locations = new Map<number, Location>();
  let dataEnd: number | undefined;
  const walk = (start: number, end: number) => {
    let i = start;
    while (i + 8 <= end) {
      let size = v.getUint32(i);
      const type = ascii(b, i + 4, 4);
      let header = 8;
      if (size === 1 && i + 16 <= end) {
        size = Number(v.getBigUint64(i + 8));
        header = 16;
      } else if (size === 0) {
        size = end - i;
      }
      if (size < header) return;
      const boxEnd = Math.min(i + size, end);
      const body = i + header;
      if (type === 'meta') walk(body + 4, boxEnd);
      else if (type === 'iprp' || type === 'ipco') walk(body, boxEnd);
      else if (type === 'ispe' && body + 12 <= boxEnd) {
        const width = v.getUint32(body + 4);
        const height = v.getUint32(body + 8);
        if (!best || width * height > best.width * best.height) best = { width, height };
      } else if (type === 'irot' && body < boxEnd) {
        quarterTurns = b[body]! & 3;
      } else if (type === 'iinf' && body + 6 <= boxEnd) {
        walk(body + 4 + (b[body] === 0 ? 2 : 4), boxEnd);
      } else if (type === 'infe' && body + 12 <= boxEnd && b[body]! >= 2) {
        const wide = b[body] === 3;
        const id = wide ? v.getUint32(body + 4) : v.getUint16(body + 4);
        const typeAt = body + 4 + (wide ? 4 : 2) + 2;
        if (typeAt + 4 <= boxEnd && ascii(b, typeAt, 4) === 'Exif') exifItem = id;
      } else if (type === 'iloc' && body + 8 <= boxEnd) {
        ({ locations, dataEnd } = readIloc(b, body + 4, boxEnd, b[body]!));
      }
      i += size;
    }
  };
  walk(0, b.length);
  const out: Header = { animated: brands.includes('avis') || brands.includes('msf1'), dataEnd };
  if (best) {
    const swap = quarterTurns % 2 === 1;
    out.width = swap ? best.height : best.width;
    out.height = swap ? best.width : best.height;
  }
  if (exifItem !== undefined) {
    out.hasExif = true;
    const at = locations.get(exifItem);
    if (at && at.offset + 4 <= b.length) {
      const end = Math.min(at.offset + at.length, b.length);
      // The payload starts with the offset of the TIFF header after these 4 bytes.
      const tiff = at.offset + 4 + v.getUint32(at.offset);
      out.hasGps = readTiff(b, tiff, end)?.hasGps ?? false;
    }
  }
  return out;
}

const SVG_UNITS: Record<string, number> = {
  '': 1,
  px: 1,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  pt: 96 / 72,
  pc: 16,
};

function svgLength(value: string | undefined): number | undefined {
  const m = value && /^\s*([0-9]*\.?[0-9]+)\s*(px|in|cm|mm|pt|pc)?\s*$/i.exec(value);
  if (!m) return undefined;
  const px = parseFloat(m[1]!) * SVG_UNITS[(m[2] ?? '').toLowerCase()]!;
  return px > 0 ? Math.round(px) : undefined;
}

/** Width and height from the root `<svg>` tag: its attributes, its viewBox, or nothing. */
function readSvg(b: Uint8Array): Header {
  const s = new TextDecoder('utf-8', { fatal: false }).decode(b.subarray(0, 64 * 1024));
  const tag = /<svg\b([^>]*)>/.exec(s)?.[1] ?? '';
  const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`).exec(tag)?.[2];
  const width = svgLength(attr('width'));
  const height = svgLength(attr('height'));
  const box = attr('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const vb =
    box && box.length === 4 && box[2]! > 0 && box[3]! > 0
      ? { width: box[2]!, height: box[3]! }
      : undefined;
  if (width && height) return { width, height };
  if (vb && width) return { width, height: Math.round((width * vb.height) / vb.width) };
  if (vb && height) return { width: Math.round((height * vb.width) / vb.height), height };
  if (vb) return { width: Math.round(vb.width), height: Math.round(vb.height) };
  return {};
}

const READERS: Record<InputFormat, (b: Uint8Array) => Header> = {
  jpeg: readJpeg,
  png: readPng,
  gif: readGif,
  webp: readWebp,
  bmp: readBmp,
  avif: readHeif,
  heic: readHeif,
  svg: readSvg,
};

/** What a file is, from as little of it as needed; null when it is not a format we open. */
export async function readFileInfo(file: Blob): Promise<ImageInfo | null> {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  const info = readImageInfo(head, file.size);
  // A long GIF may only show its second frame further in.
  if (info?.format === 'gif' && !info.animated && file.size > SNIFF_BYTES)
    return readImageInfo(new Uint8Array(await file.arrayBuffer())) ?? info;
  return info;
}

/**
 * Everything the first bytes say about an image, or null when it is not a format we open.
 * `fileSize` is the whole file's, when `b` is only its start.
 */
export function readImageInfo(b: Uint8Array, fileSize = b.length): ImageInfo | null {
  const format = detectFormat(b);
  if (!format) return null;
  let header: Header = {};
  try {
    header = READERS[format](b);
  } catch {
    // A damaged header: the decoder will have the final say.
  }
  const info: ImageInfo = {
    format,
    orientation: header.orientation ?? 1,
    animated: header.animated ?? false,
    hasExif: header.hasExif ?? false,
    hasGps: header.hasGps ?? false,
  };
  if (header.width && header.height) {
    info.width = header.width;
    info.height = header.height;
  }
  if (header.dataEnd && fileSize < header.dataEnd) info.truncated = true;
  return info;
}
