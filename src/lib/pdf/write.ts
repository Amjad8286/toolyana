import {
  PDFArray,
  PDFDict,
  PDFInvalidObject,
  PDFNumber,
  PDFStream,
  type PDFContext,
  type PDFObject,
  type PDFRef,
} from '@cantoo/pdf-lib';
import { name, nameAt } from './objects';

/** Data from this size on is handed over as it is. Smaller pieces are gathered into one. */
const LARGE = 64 * 1024;
/** How many small objects are compressed together. */
const PACK = 200;
/** The bytes of a row in the table of places, and PNG's name for "the difference from above". */
const ROW = 7;
const UP = 2;

/** A file in pieces, for a Blob. Photos and fonts aren't copied: that would take twice the memory. */
class Pieces {
  readonly all: Uint8Array<ArrayBuffer>[] = [];
  length = 0;
  private buffer = new Uint8Array(LARGE);
  private used = 0;

  add(piece: string | Uint8Array) {
    const bytes = typeof piece === 'string' ? bytesFrom(piece) : piece;
    this.length += bytes.length;
    if (this.used + bytes.length > LARGE) this.close();
    if (bytes.length >= LARGE) this.all.push(bytes as Uint8Array<ArrayBuffer>);
    else {
      this.buffer.set(bytes, this.used);
      this.used += bytes.length;
    }
  }

  close() {
    if (this.used === 0) return;
    this.all.push(this.buffer.subarray(0, this.used));
    this.buffer = new Uint8Array(LARGE);
    this.used = 0;
  }
}

/** A character for each byte, as pdf-lib keeps texts. */
function bytesFrom(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

/** An object as the file spells it, without the spaces pdf-lib puts in: they add up. */
function spell(object: PDFObject): string {
  if (object instanceof PDFDict) {
    const entries = object.entries().map(([key, value]) => key.toString() + after(spell(value)));
    return `<<${entries.join('')}>>`;
  }
  if (object instanceof PDFArray) {
    let text = '[';
    for (const value of object.asArray())
      text += /[)>\]\[]$/.test(text) ? spell(value) : after(spell(value));
    return `${text}]`;
  }
  return object.toString();
}

/** A word that follows another needs a space between, unless it starts with a mark of its own. */
const after = (word: string) => (/^[/(<[]/.test(word) ? word : ` ${word}`);

export interface WriteOptions {
  /**
   * Some programs that receive PDFs (upload forms, mostly) look for the pages by searching the
   * file, so those stay readable, unless size matters more.
   */
  packPages?: boolean;
  /** Every object on its own and a plain table of where they are, as all files had up to 2003. */
  unpacked?: boolean;
}

type Place = readonly [kind: number, where: number, place: number];

/** Where each object is, in words: a list for every run of numbers without a gap. */
function plainTable(places: readonly Place[]): string {
  const row = (where: number, generation: number, kind: string) =>
    `${String(where).padStart(10, '0')} ${String(generation).padStart(5, '0')} ${kind} \n`;
  let text = 'xref\n';
  let rows = [row(0, 0xffff, 'f')];
  for (let i = 1, first = 0; i <= places.length; i++) {
    const place = places[i];
    if (place) {
      if (rows.length === 0) first = i;
      rows.push(row(place[1], place[2], 'n'));
    } else if (rows.length > 0) {
      text += `${first} ${rows.length}\n${rows.join('')}`;
      rows = [];
    }
  }
  return text;
}

/** The new file. pdf-lib's own writer slows down with the square of the number of objects. */
export function writePdf(
  context: PDFContext,
  { packPages = false, unpacked = false }: WriteOptions = {},
): Uint8Array<ArrayBuffer>[] {
  const { Root, Info, ID } = context.trailerInfo;
  const file = new Pieces();
  // Where each object is, by its number: [1, offset, generation], or [2, the pack it's in, its
  // place there].
  const places: Place[] = [];

  const write = ({ objectNumber, generationNumber }: PDFRef, object: PDFObject) => {
    places[objectNumber] = [1, file.length, generationNumber];
    file.add(`${objectNumber} ${generationNumber} obj\n`);
    if (object instanceof PDFStream) {
      const contents = object.getContents();
      object.dict.set(name('Length'), PDFNumber.of(contents.length));
      file.add(`${spell(object.dict)}\nstream\n`);
      file.add(contents);
      file.add('\nendstream');
    } else if (object instanceof PDFInvalidObject) {
      // What couldn't be read is written as it was found.
      const bytes = new Uint8Array(object.sizeInBytes());
      object.copyBytesInto(bytes, 0);
      file.add(bytes);
    } else file.add(spell(object));
    file.add('\nendobj\n');
  };

  const inSight = packPages ? /^(Catalog|Pages)$/ : /^(Catalog|Pages?)$/;
  const canPack = ({ generationNumber }: PDFRef, object: PDFObject) =>
    !unpacked &&
    generationNumber === 0 &&
    !(object instanceof PDFStream || object instanceof PDFInvalidObject) &&
    !(object instanceof PDFDict && inSight.test(nameAt(object, 'Type') ?? ''));

  // The four bytes tell programs that move files around that this isn't text.
  file.add('%PDF-1.7\n%');
  file.add(Uint8Array.of(0xe2, 0xe3, 0xcf, 0xd3, 0x0a));

  let small: [PDFRef, PDFObject][] = [];
  const pack = () => {
    if (small.length === 0) return;
    const ref = context.nextRef();
    let index = '';
    let objects = '';
    small.forEach(([{ objectNumber }, object], i) => {
      places[objectNumber] = [2, ref.objectNumber, i];
      index += `${objectNumber} ${objects.length} `;
      objects += `${spell(object)} `;
    });
    const settings = { Type: 'ObjStm', N: small.length, First: index.length };
    write(ref, context.flateStream(bytesFrom(index + objects), settings));
    small = [];
  };
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!canPack(ref, object)) write(ref, object);
    else if (small.push([ref, object]) === PACK) pack();
  }
  pack();

  const start = file.length;
  const trailer = { Root, ...(Info && { Info }), ...(ID && { ID }) };
  if (unpacked) {
    file.add(plainTable(places));
    file.add(`trailer\n${spell(context.obj({ Size: places.length, ...trailer }))}\n`);
    file.add(`startxref\n${start}\n%%EOF\n`);
    file.close();
    return file.all;
  }
  const table = context.nextRef();
  places[table.objectNumber] = [1, start, 0];
  const size = table.objectNumber + 1;
  // Each row is stored as the difference from the one above it, which is nearly always the same.
  const rows = new Uint8Array(size * (ROW + 1));
  const above = new Uint8Array(ROW);
  const row = new DataView(new ArrayBuffer(ROW));
  for (let i = 0; i < size; i++) {
    // A number without an object: nothing was left to write under it.
    const [kind, where, place] = places[i] ?? [0, 0, i === 0 ? 0xffff : 0];
    row.setUint8(0, kind);
    row.setUint32(1, where);
    row.setUint16(5, place);
    rows[i * (ROW + 1)] = UP;
    for (let k = 0; k < ROW; k++) {
      const byte = row.getUint8(k);
      rows[i * (ROW + 1) + 1 + k] = byte - above[k]!;
      above[k] = byte;
    }
  }
  write(
    table,
    context.flateStream(rows, {
      Type: 'XRef',
      Size: size,
      W: [1, 4, 2],
      DecodeParms: { Predictor: 12, Columns: ROW },
      ...trailer,
    }),
  );
  file.add(`startxref\n${start}\n%%EOF\n`);
  file.close();
  return file.all;
}
