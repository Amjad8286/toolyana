import { PDFArray, PDFDict, PDFName, decodePDFRawStream, type PDFRawStream } from '@cantoo/pdf-lib';
import { at, numberAt } from './objects';

/** The names of a stream's filters, in the order they are undone. */
export function filtersOf(dict: PDFDict): string[] {
  const value = at(dict, 'Filter');
  const all = value instanceof PDFArray ? value.asArray() : [value];
  return all.flatMap((filter) => {
    const entry = dict.context.lookup(filter);
    return entry instanceof PDFName ? [entry.decodeText()] : [];
  });
}

/** The settings of a stream's filters, in the same order. */
function settingsOf({ dict }: PDFRawStream): (PDFDict | undefined)[] {
  const value = at(dict, 'DecodeParms');
  const all = value instanceof PDFArray ? value.asArray() : [value];
  return all.map((entry) => {
    const settings = dict.context.lookup(entry);
    return settings instanceof PDFDict ? settings : undefined;
  });
}

/** What a stream holds, unpacked. Null if it is damaged, or holds a photo in a format of its own. */
export function decoded(stream: PDFRawStream): Uint8Array | null {
  const settings = settingsOf(stream);
  const last = settings.pop();
  const prepared = (dict: PDFDict | undefined) => (dict && numberAt(dict, 'Predictor')) ?? 1;
  if (settings.some((dict) => prepared(dict) > 1)) return null;
  let bytes: Uint8Array;
  try {
    bytes = decodePDFRawStream(stream).decode();
  } catch {
    return null;
  }
  // pdf-lib leaves this last step out.
  if (!last || prepared(last) === 1) return bytes;
  const colours = numberAt(last, 'Colors') ?? 1;
  const bits = numberAt(last, 'BitsPerComponent') ?? 8;
  const row = Math.ceil((colours * bits * (numberAt(last, 'Columns') ?? 1)) / 8);
  const pixel = Math.max(1, (colours * bits) >> 3);
  if (!(row > 0)) return null;
  if (prepared(last) === 2) return bits === 8 ? undoTiff(bytes, row, pixel) : null;
  return prepared(last) >= 10 && prepared(last) <= 15 ? undoPng(bytes, row, pixel) : null;
}

/** Each number was stored as the difference from the one a pixel before it. */
function undoTiff(bytes: Uint8Array, row: number, pixel: number): Uint8Array {
  for (let start = 0; start < bytes.length; start += row) {
    const end = Math.min(start + row, bytes.length);
    for (let i = start + pixel; i < end; i++) bytes[i]! += bytes[i - pixel]!;
  }
  return bytes;
}

/**
 * Each row was stored as the difference from a guess, and starts with a byte that says which. The
 * result takes the place of the data, a byte less for each row, as pictures can be very large.
 */
function undoPng(bytes: Uint8Array, row: number, pixel: number): Uint8Array | null {
  const rows = Math.ceil(bytes.length / (row + 1));
  const none = new Uint8Array(row);
  let to = 0;
  for (let y = 0; y < rows; y++) {
    const from = y * (row + 1) + 1;
    const kind = bytes[from - 1]!;
    const length = Math.min(row, bytes.length - from);
    const above = y > 0 ? bytes.subarray(to - row, to) : none;
    if (kind > 4) return null;
    for (let x = 0; x < length; x++, to++) {
      const left = x >= pixel ? bytes[to - pixel]! : 0;
      const up = above[x]!;
      let guess = 0;
      if (kind === 1) guess = left;
      else if (kind === 2) guess = up;
      else if (kind === 3) guess = (left + up) >> 1;
      else if (kind === 4) {
        // Whichever of the three neighbours is nearest to left + up − corner.
        const corner = x >= pixel ? above[x - pixel]! : 0;
        const [a, b] = [Math.abs(up - corner), Math.abs(left - corner)];
        const c = Math.abs(left + up - 2 * corner);
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      bytes[to] = bytes[from + x]! + guess;
    }
  }
  return bytes.subarray(0, to);
}
