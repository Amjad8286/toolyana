import {
  PDFArray,
  PDFDict,
  PDFInvalidObject,
  PDFRawStream,
  PDFRef,
  PDFStream,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { mapInTurns } from '@/lib/files/turns';
import { shrinkInks } from './inks';
import { arrayAt, at, name, nameAt } from './objects';
import type { OpenPdf } from './open';
import { innerFile, picturesIn, shrinkMasks, type Picture, type PictureJob } from './pictures';
import { stampSignatures } from './signatures';
import { decoded, filtersOf } from './streams';
import { writePdf } from './write';

/**
 * The same PDF in less space. It is changed where it stands, not put together again from its
 * pages, so what it has stays: text, links, bookmarks, fields, layers, tags, attached files.
 */

export interface CompressSettings {
  /** The most pixels a picture keeps for each inch on paper. */
  dpi: number;
  /** 1 to 100. */
  quality: number;
  /** How many pictures are worked on at once, and how large one may be to be unpacked. */
  atOnce: number;
  mostPixels: number;
}

/** Makes a grey or colour picture smaller, as a JPG of its target size. Null if it can't. */
export type Shrink = (job: PictureJob) => Promise<Uint8Array | null>;

/** What became of the pictures of a file. */
export interface PictureCounts {
  /** Those that take up any space worth mentioning. */
  pictures: number;
  shrunk: number;
  /** Pictures that could be made smaller, but not at these settings. */
  left: number;
}

export interface Compressed extends PictureCounts {
  /** In pieces, for a Blob. */
  file: Uint8Array<ArrayBuffer>[];
}

/** A picture that takes less than this has next to nothing to give. */
const WORTH_A_TRY = 4096;
/**
 * Smaller drawings aren't shared. Many of them are the looks of empty form fields, which some
 * programs draw into when a field is filled in: shared ones would all show the same.
 */
const SMALL_DRAWING = 1024;

export async function compress(
  open: OpenPdf,
  { dpi, quality, atOnce, mostPixels }: CompressSettings,
  shrink: Shrink,
  onProgress: (progress: number) => void = () => {},
): Promise<Compressed> {
  const { context } = open;
  stampSignatures(open);
  dropExtras(open);
  dropUnused(context);
  pack(open);
  shareTwins(context);
  shrinkMasks(open, dpi);

  const pictures = picturesIn(open).filter((picture) => picture.bytes >= WORTH_A_TRY);
  const total = pictures.reduce((sum, picture) => sum + picture.bytes, 0);
  // On its own, so that nothing holds the unpacked picture while the smaller one is made.
  const start = (picture: Picture) => {
    const job = picture.job(dpi, mostPixels);
    return job && (job.kind === 'ink' ? shrinkInks(job, quality) : shrink(job));
  };
  let done = 0;
  let shrunk = 0;
  let left = 0;
  await mapInTurns(pictures, atOnce, async (picture) => {
    const work = start(picture);
    const jpg = await work;
    if (jpg && picture.replace(jpg)) shrunk++;
    else if (work) left++;
    done += picture.bytes;
    onProgress(done / total);
  });
  dropUnused(context);
  const file = writePdf(context, { packPages: true, unpacked: followsOldRules(open) });
  return { file, pictures: pictures.length, shrunk, left };
}

/** PDF/A-1, for files that must last, allows only what PDF could do in 2001. */
function followsOldRules({ catalog }: OpenPdf): boolean {
  const description = at(catalog, 'Metadata');
  const bytes = description instanceof PDFRawStream && decoded(description);
  return !!bytes && /pdfaid:part(>|\s*=\s*["'])\s*1\b/.test(new TextDecoder().decode(bytes));
}

/** Every list and dictionary of the file, however deep inside another. */
function* containers(context: PDFContext): Generator<PDFDict | PDFArray> {
  for (const [, object] of context.enumerateIndirectObjects()) {
    const waiting: PDFObject[] = [object];
    while (waiting.length > 0) {
      const value = waiting.pop()!;
      if (value instanceof PDFStream) waiting.push(value.dict);
      else if (value instanceof PDFDict || value instanceof PDFArray) {
        yield value;
        for (const inner of value instanceof PDFDict ? value.values() : value.asArray())
          waiting.push(inner);
      }
    }
  }
}

/** Small pictures of pages, editors' private data, and notes about where each picture came from. */
function dropExtras({ context, catalog, pages }: OpenPdf) {
  catalog.delete(name('PieceInfo'));
  for (const { dict } of pages) for (const key of ['Thumb', 'PieceInfo']) dict.delete(name(key));
  for (const container of containers(context)) {
    if (!(container instanceof PDFDict) || container === catalog) continue;
    if (nameAt(container, 'Subtype') === 'Form') container.delete(name('PieceInfo'));
    // By what it leads to, as a font or a picture may well be called "Metadata".
    const notes = at(container, 'Metadata');
    if (notes instanceof PDFRawStream && nameAt(notes.dict, 'Type') === 'Metadata')
      container.delete(name('Metadata'));
  }
}

/** Deletes what nothing leads to: old versions, leftovers, and what the steps before took out. */
function dropUnused(context: PDFContext) {
  const used = new Set<PDFRef>();
  const { Root, Info } = context.trailerInfo;
  const waiting = [Root, Info];
  while (waiting.length > 0) {
    let value = waiting.pop();
    if (value instanceof PDFRef) {
      if (used.has(value)) continue;
      used.add(value);
      value = context.lookup(value);
    }
    // Something that can't be read may lead anywhere, so nothing can be said to be unused.
    if (value instanceof PDFInvalidObject) return;
    const inside = value instanceof PDFStream ? value.dict : value;
    if (inside instanceof PDFDict) for (const inner of inside.values()) waiting.push(inner);
    else if (inside instanceof PDFArray) for (const inner of inside.asArray()) waiting.push(inner);
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!used.has(ref)) context.delete(ref);
}

const streams = (context: PDFContext) =>
  context
    .enumerateIndirectObjects()
    .filter((entry): entry is [PDFRef, PDFRawStream] => entry[1] instanceof PDFRawStream);

/** Formats that pack pictures their own way. */
const PICTURE_FORMATS = new Set(['DCTDecode', 'JPXDecode', 'JBIG2Decode', 'CCITTFaxDecode']);

/** Packs data that is stored plainly, as letters, in the ways of long ago, or not very well. */
function pack({ context, catalog }: OpenPdf) {
  const description = at(catalog, 'Metadata');
  for (const [ref, stream] of streams(context)) {
    const { dict, contents } = stream;
    // The writer fills it in. Until then it only makes equal streams look different.
    dict.delete(name('Length'));
    // Programs that only want a file's title look for this without unpacking anything.
    if (stream === description) continue;
    const filters = filtersOf(dict);
    const last = filters.at(-1);
    // A packed picture can be very large, and is about to be made smaller in a better way.
    if (last === 'FlateDecode' && filters.length === 1 && nameAt(dict, 'Subtype') === 'Image')
      continue;
    let smaller: Uint8Array | null | undefined;
    let settings: PDFObject | undefined;
    if (last && PICTURE_FORMATS.has(last)) {
      smaller = innerFile(stream);
      settings = arrayAt(dict, 'DecodeParms')?.asArray().at(-1);
    } else {
      const bytes = decoded(stream);
      smaller = bytes && context.flateStream(bytes).contents;
    }
    if (!smaller || smaller.length >= contents.length) continue;
    dict.set(name('Filter'), last && PICTURE_FORMATS.has(last) ? name(last) : name('FlateDecode'));
    dict.delete(name('DecodeParms'));
    if (settings) dict.set(name('DecodeParms'), settings);
    context.assign(ref, PDFRawStream.of(dict, smaller));
  }
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/**
 * Fonts, pictures and drawings that were saved more than once, as when a file was joined from
 * others, become one. Sharing the parts of two things can make those two the same as well.
 */
function shareTwins(context: PDFContext) {
  for (;;) {
    const known = new Map<string, [PDFRef, PDFRawStream][]>();
    const twins = new Map<PDFObject, PDFRef>();
    for (const [ref, stream] of streams(context)) {
      const small = stream.contents.length < SMALL_DRAWING;
      if (small && nameAt(stream.dict, 'Subtype') === 'Form') continue;
      const key = `${stream.contents.length} ${stream.dict}`;
      const alike = known.get(key) ?? [];
      const twin = alike.find(([, other]) => sameBytes(other.contents, stream.contents));
      if (twin) twins.set(ref, twin[0]);
      else known.set(key, [...alike, [ref, stream]]);
    }
    if (twins.size === 0) return;
    for (const container of containers(context)) {
      if (container instanceof PDFDict) {
        for (const [key, value] of container.entries()) {
          const twin = twins.get(value);
          if (twin) container.set(key, twin);
        }
      } else
        container.asArray().forEach((value, i) => {
          const twin = twins.get(value);
          if (twin) container.set(i, twin);
        });
    }
    for (const ref of twins.keys()) context.delete(ref as PDFRef);
  }
}
