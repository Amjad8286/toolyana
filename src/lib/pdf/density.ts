/**
 * Writes a picture's resolution into its file. Browsers put 72 or 96 DPI, or nothing, into every
 * picture they save, and print shops and upload forms go by that number. Nothing else changes.
 */
export async function withDpi(picture: Blob, dpi: number): Promise<Blob> {
  if (picture.type !== 'image/jpeg' && picture.type !== 'image/png') return picture;
  const bytes = new Uint8Array(await picture.arrayBuffer());
  const parts = picture.type === 'image/png' ? pngParts(bytes, dpi) : jpgParts(bytes, dpi);
  return new Blob(parts, { type: picture.type });
}

type Bytes = Uint8Array<ArrayBuffer>;

function jpgParts(bytes: Bytes, dpi: number): Bytes[] {
  const header = Uint8Array.of(
    ...[0xff, 0xe0, 0, 16],
    ...[0x4a, 0x46, 0x49, 0x46, 0], // JFIF
    ...[1, 2], // its version
    ...[1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255], // dots an inch, across and down
    ...[0, 0], // no small picture
  );
  const parts = [bytes.subarray(0, 2), header];
  let i = 2;
  // The headers come first. The rest, from the first table on, is the picture itself.
  while (bytes[i] === 0xff && bytes[i + 1]! >= 0xe0 && bytes[i + 1]! <= 0xef) {
    const end = i + 2 + ((bytes[i + 2]! << 8) | bytes[i + 3]!);
    const isDensity = bytes[i + 1] === 0xe0 || bytes[i + 1] === 0xe1; // JFIF, EXIF
    if (!isDensity) parts.push(bytes.subarray(i, end));
    i = end;
  }
  return [...parts, bytes.subarray(i)];
}

/** "\x89PNG…" and the first chunk, which holds the size. */
const PNG_HEAD = 8 + 25;

function pngParts(bytes: Bytes, dpi: number): Bytes[] {
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  const perMetre = Math.round(dpi / 0.0254);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  view.setUint32(8, perMetre);
  view.setUint32(12, perMetre);
  chunk[16] = 1; // metres
  view.setUint32(17, crc32(chunk.subarray(4, 17)));

  const parts = [bytes.subarray(0, PNG_HEAD), chunk];
  const whole = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let from = PNG_HEAD;
  for (let i = from; i + 12 <= bytes.length;) {
    const end = i + 12 + whole.getUint32(i);
    if (whole.getUint32(i + 4) === view.getUint32(4)) {
      parts.push(bytes.subarray(from, i));
      from = end;
    }
    i = end;
  }
  return [...parts, bytes.subarray(from)];
}

/** The checksum that PNG chunks end with. */
function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}
