import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFNumber,
  PDFRef,
  ParseSpeeds,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { PdfError } from './errors';
import {
  arrayAt,
  at,
  dictAt,
  isTrue,
  name,
  nameAt,
  nameTree,
  numberAt,
  rectangle,
} from './objects';

/** One page of a file, as the page tree gives it. */
export interface SourcePage {
  /** Null in the rare file that writes a page straight into the tree. */
  ref: PDFRef | null;
  dict: PDFDict;
  /** What the page takes from the tree above it: size, crop, turn and resources. */
  inherited: ReadonlyMap<string, PDFObject>;
}

/** "limits": it opens without a password, but its author doesn't allow changes or copying. */
export type Lock = 'none' | 'password' | 'limits';

export interface OpenPdf {
  context: PDFContext;
  catalog: PDFDict;
  pages: SourcePage[];
  lock: Lock;
}

/** What the page shows about a file, and what a new PDF made from it can't keep. */
export interface PdfFacts {
  /** Each page's size in points, as it is shown: cropped and turned. */
  sizes: { width: number; height: number }[];
  lock: Lock;
  signed: boolean;
  bookmarks: boolean;
  attachments: boolean;
}

const INHERITED = ['Resources', 'MediaBox', 'CropBox', 'Rotate'] as const;
/** US Letter, which readers use for a page that gives no size. */
export const NO_SIZE = { left: 0, bottom: 0, right: 612, top: 792 };

/** The header may have junk before it, but only in the first kilobyte, as Acrobat reads it. */
function checkHeader(bytes: Uint8Array) {
  const start = String.fromCharCode(...bytes.subarray(0, 1024));
  if (start.includes('%PDF-')) return;
  const image = /^(\xff\xd8\xff|\x89PNG|GIF8|BM|RIFF[^]{4}WEBP|[^]{4}ftyp(hei|hev|mif1|avif))/;
  throw new PdfError(image.test(start) ? 'is-image' : 'not-pdf');
}

async function load(bytes: Uint8Array, password: string) {
  try {
    return await PDFDocument.load(bytes, {
      password,
      updateMetadata: false,
      parseSpeed: ParseSpeeds.Fastest,
    });
  } catch (error) {
    if (error instanceof RangeError) throw error;
    const message = error instanceof Error ? error.message : '';
    if (message === 'NEEDS PASSWORD') throw new PdfError('needs-password');
    if (message === 'Password incorrect') throw new PdfError('wrong-password');
    if (/encryption (method|algorithm)|key length/.test(message))
      throw new PdfError('unsupported-lock');
    throw new PdfError('damaged');
  }
}

/** Opens a PDF. A password is only used when the file needs one. */
export async function openPdf(bytes: Uint8Array, password?: string): Promise<OpenPdf> {
  checkHeader(bytes);
  let lock: Lock = 'none';
  let doc: PDFDocument;
  try {
    // Files that only limit what can be done with them open with an empty password.
    doc = await load(bytes, '');
    if (doc.context.isDecrypted && isLimited(doc.context)) lock = 'limits';
  } catch (error) {
    if (!(error instanceof PdfError) || error.code !== 'needs-password' || !password) throw error;
    doc = await load(bytes, password);
    lock = 'password';
  }

  const { context } = doc;
  const catalog = context.lookup(context.trailerInfo.Root);
  if (!(catalog instanceof PDFDict)) throw new PdfError('damaged');
  if (isXfaOnly(catalog)) throw new PdfError('xfa-form');
  const pages = pagesOf(context, catalog);
  if (pages.length === 0) throw new PdfError('damaged');
  return { context, catalog, pages, lock };
}

/** Whether the author switched off changing or copying. pdf-lib lets go of the trailer's entry. */
function isLimited(context: PDFContext): boolean {
  for (const [, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict) || nameAt(object, 'Filter') !== 'Standard') continue;
    const allowed = numberAt(object, 'P');
    if (allowed === undefined || !at(object, 'O') || !at(object, 'U')) continue;
    const CHANGE = 1 << 3;
    const COPY = 1 << 4;
    return !(allowed & CHANGE) || !(allowed & COPY);
  }
  return true;
}

/**
 * A form whose pages exist only as XFA, Adobe's own format. The PDF inside holds one page that
 * says "Please wait…", and joining that would lose the form without a word.
 */
function isXfaOnly(catalog: PDFDict): boolean {
  const form = dictAt(catalog, 'AcroForm');
  if (!form || !at(form, 'XFA')) return false;
  return isTrue(at(catalog, 'NeedsRendering')) || !arrayAt(form, 'Fields')?.size();
}

/** The pages in order. Walks the tree by its shape, as some files leave out the types. */
function pagesOf(context: PDFContext, catalog: PDFDict): SourcePage[] {
  const pages: SourcePage[] = [];
  const seen = new Set<PDFObject>();
  const waiting: { value: PDFObject | undefined; inherited: SourcePage['inherited'] }[] = [
    { value: catalog.get(name('Pages')), inherited: new Map() },
  ];
  while (waiting.length > 0) {
    const { value, inherited } = waiting.pop()!;
    const node = context.lookup(value);
    // A loop in the tree would never end.
    if (!(node instanceof PDFDict) || seen.has(node)) continue;
    seen.add(node);

    const kids = arrayAt(node, 'Kids');
    if (!kids) {
      if (nameAt(node, 'Type') !== 'Pages')
        pages.push({ ref: value instanceof PDFRef ? value : null, dict: node, inherited });
      continue;
    }
    const below = new Map(inherited);
    for (const key of INHERITED) {
      const own = node.get(name(key));
      if (own) below.set(key, own);
    }
    // Last in, first out: push them backwards to read them forwards.
    for (let i = kids.size() - 1; i >= 0; i--)
      waiting.push({ value: kids.get(i), inherited: below });
  }
  return pages;
}

/** A page's own value, or the one it takes from the tree. Not followed if it is a reference. */
export const pageValue = (page: SourcePage, key: string): PDFObject | undefined =>
  page.dict.get(name(key)) ?? page.inherited.get(key);

/** One of the page's boxes. Undefined if it's missing, or has no size. */
export function pageRectangle(page: SourcePage, key: string, context: PDFContext) {
  const box = rectangle(context.lookup(pageValue(page, key)), context);
  return box && box.right > box.left && box.top > box.bottom ? box : undefined;
}

/** The page's turn: 0, 90, 180 or 270 degrees clockwise. */
export function pageTurn(page: SourcePage, context: PDFContext): number {
  const value = context.lookup(pageValue(page, 'Rotate'));
  const degrees = value instanceof PDFNumber ? value.asNumber() : 0;
  return Number.isFinite(degrees) ? (((Math.round(degrees / 90) * 90) % 360) + 360) % 360 : 0;
}

/** The part of the page that is shown. */
export function shownBox(page: SourcePage, context: PDFContext) {
  const media = pageRectangle(page, 'MediaBox', context) ?? NO_SIZE;
  const crop = pageRectangle(page, 'CropBox', context) ?? media;
  const shown = {
    left: Math.max(crop.left, media.left),
    bottom: Math.max(crop.bottom, media.bottom),
    right: Math.min(crop.right, media.right),
    top: Math.min(crop.top, media.top),
  };
  return shown.right > shown.left && shown.top > shown.bottom ? shown : media;
}

function sizeOf(page: SourcePage, context: PDFContext) {
  const box = shownBox(page, context);
  const unit = numberAt(page.dict, 'UserUnit') ?? 1;
  const width = (box.right - box.left) * unit;
  const height = (box.top - box.bottom) * unit;
  return pageTurn(page, context) % 180 === 0 ? { width, height } : { width: height, height: width };
}

function isSigned(catalog: PDFDict): boolean {
  const form = dictAt(catalog, 'AcroForm');
  if (!form) return false;
  const seen = new Set<PDFObject>();
  const waiting: (PDFObject | undefined)[] = [arrayAt(form, 'Fields')];
  while (waiting.length > 0) {
    const value = waiting.pop();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    if (value instanceof PDFArray)
      for (let i = 0; i < value.size(); i++) waiting.push(value.lookup(i));
    else if (value instanceof PDFDict) {
      if (nameAt(value, 'FT') === 'Sig' && dictAt(value, 'V')) return true;
      waiting.push(arrayAt(value, 'Kids'));
    }
  }
  return false;
}

export function factsOf({ context, catalog, pages, lock }: OpenPdf): PdfFacts {
  const names = dictAt(catalog, 'Names');
  const outlines = dictAt(catalog, 'Outlines');
  return {
    sizes: pages.map((page) => sizeOf(page, context)),
    lock,
    signed: isSigned(catalog),
    bookmarks: !!outlines && !!dictAt(outlines, 'First'),
    attachments: !nameTree(names && dictAt(names, 'EmbeddedFiles')).next().done,
  };
}
