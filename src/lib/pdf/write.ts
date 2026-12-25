import {
  PDFDict,
  PDFNumber,
  PDFObjectStream,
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

/** A file in pieces, for a Blob. Photos and fonts aren't copied: that would take twice the memory. */
class Pieces {
  readonly all: Uint8Array<ArrayBuffer>[] = [];
  length = 0;
  private buffer = new Uint8Array(LARGE);
  private used = 0;

  add(piece: string | Uint8Array) {
    const bytes = typeof piece === 'string' ? new TextEncoder().encode(piece) : piece;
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

const bytesOf = (object: PDFObject) => {
  const bytes = new Uint8Array(object.sizeInBytes());
  object.copyBytesInto(bytes, 0);
  return bytes;
};

/**
 * Some programs that receive PDFs (upload forms, mostly) look for the pages by searching the
 * file, so those stay readable. Everything else that is small gets compressed.
 */
const staysInSight = (object: PDFObject) =>
  object instanceof PDFDict && /^(Catalog|Pages?)$/.test(nameAt(object, 'Type') ?? '');

/** The new file. pdf-lib's own writer slows down with the square of the number of objects. */
export function writePdf(context: PDFContext, catalog: PDFRef): Uint8Array<ArrayBuffer>[] {
  const file = new Pieces();
  // Where each object is, by its number: [1, offset, 0], or [2, the pack it's in, its place there].
  const places: [kind: number, where: number, place: number][] = [];

  const write = ({ objectNumber }: PDFRef, object: PDFObject) => {
    places[objectNumber] = [1, file.length, 0];
    file.add(`${objectNumber} 0 obj\n`);
    if (object instanceof PDFStream) {
      const contents = object.getContents();
      object.dict.set(name('Length'), PDFNumber.of(contents.length));
      file.add(bytesOf(object.dict));
      file.add('\nstream\n');
      file.add(contents);
      file.add('\nendstream');
    } else file.add(bytesOf(object));
    file.add('\nendobj\n');
  };

  // The four bytes tell programs that move files around that this isn't text.
  file.add('%PDF-1.7\n%');
  file.add(Uint8Array.of(0xe2, 0xe3, 0xcf, 0xd3, 0x0a));

  let small: [PDFRef, PDFObject][] = [];
  const pack = () => {
    if (small.length === 0) return;
    const ref = context.nextRef();
    small.forEach(([{ objectNumber }], i) => (places[objectNumber] = [2, ref.objectNumber, i]));
    write(ref, PDFObjectStream.withContextAndObjects(context, small));
    small = [];
  };
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (object instanceof PDFStream || staysInSight(object)) write(ref, object);
    else if (small.push([ref, object]) === PACK) pack();
  }
  pack();

  const start = file.length;
  const table = context.nextRef();
  places[table.objectNumber] = [1, start, 0];
  const size = table.objectNumber + 1;
  const rows = new DataView(new ArrayBuffer(size * 7));
  for (let i = 0; i < size; i++) {
    // A number without an object: nothing was left to write under it.
    const [kind, where, place] = places[i] ?? [0, 0, i === 0 ? 0xffff : 0];
    rows.setUint8(i * 7, kind);
    rows.setUint32(i * 7 + 1, where);
    rows.setUint16(i * 7 + 5, place);
  }
  write(
    table,
    context.flateStream(new Uint8Array(rows.buffer), {
      Type: 'XRef',
      Size: size,
      W: [1, 4, 2],
      Root: catalog,
    }),
  );
  file.add(`startxref\n${start}\n%%EOF\n`);
  file.close();
  return file.all;
}
