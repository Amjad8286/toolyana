import { joinBytes } from '@/lib/files/bytes';

/** A PNG, with the ways a PDF can hold it. */
export interface PngImage {
  width: number;
  height: number;
  /** Bits for each colour. */
  bits: number;
  /**
   * The compressed rows, which a PDF can hold as they are. Null if the picture has clear parts or
   * comes in passes: those have to be taken apart first.
   */
  rows: Uint8Array | null;
  colours: 'grey' | 'rgb' | 'palette';
  palette: Uint8Array | null;
  /** The file with only its picture: no notes, and one still if it moves. */
  file: Uint8Array;
  /** The ICC colour profile, still compressed, if there is one. */
  profile: Uint8Array | null;
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PICTURE = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);

/** Null if it isn't a whole PNG, or is Apple's own kind, which only Apple's programs open. */
export function readPng(bytes: Uint8Array): PngImage | null {
  if (bytes.length < 33 || SIGNATURE.some((value, i) => bytes[i] !== value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept = [bytes.subarray(0, 8)];
  const chunks = new Map<string, Uint8Array[]>();
  for (let i = 8; i + 12 <= bytes.length;) {
    const end = i + 12 + view.getUint32(i);
    if (end > bytes.length) break;
    const type = String.fromCharCode(...bytes.subarray(i + 4, i + 8));
    chunks.set(type, [...(chunks.get(type) ?? []), bytes.subarray(i + 8, end - 4)]);
    if (PICTURE.has(type)) kept.push(bytes.subarray(i, end));
    if (type === 'IEND') break;
    i = end;
  }
  const rows = chunks.get('IDAT');
  if (!chunks.has('IHDR') || !chunks.has('IEND') || !rows || chunks.has('CgBI')) return null;

  const [bits, type, , , passes] = bytes.subarray(24, 29) as unknown as [
    number,
    number,
    number,
    number,
    number,
  ];
  const palette = chunks.get('PLTE')?.[0] ?? null;
  const profile = chunks.get('iCCP')?.[0];
  const isWhole = (type === 0 || type === 2 || (type === 3 && palette)) && passes === 0;
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
    bits,
    rows: isWhole && !chunks.has('tRNS') ? joinBytes(rows) : null,
    colours: type === 3 ? 'palette' : type === 2 ? 'rgb' : 'grey',
    palette,
    file: joinBytes(kept),
    // Its name comes first, then a zero, then the way it is compressed: there is only one.
    profile: profile ? profile.subarray(profile.indexOf(0) + 2) : null,
  };
}
