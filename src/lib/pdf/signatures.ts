import { PDFDict, PDFRawStream, type PDFArray, type PDFObject } from '@cantoo/pdf-lib';
import { arrayAt, at, dictAt, name, nameAt, rectangle } from './objects';
import type { OpenPdf } from './open';

/** How far up a field's settings may sit. Real forms use a handful; a loop would never end. */
const DEEPEST = 50;

/** A field's own value, or the one it takes from the field it belongs to. */
export function inherited(field: PDFDict, key: string): PDFObject | undefined {
  let dict: PDFDict | undefined = field;
  for (let i = 0; dict && i < DEEPEST; i++) {
    const value = at(dict, key);
    if (value) return value;
    dict = dictAt(dict, 'Parent');
  }
  return undefined;
}

/** Whether a field, or its box on a page, holds a signature. An empty box to sign in doesn't. */
export const isSignature = (field: PDFDict) =>
  inherited(field, 'FT') === name('Sig') && inherited(field, 'V') instanceof PDFDict;

/** What shows of a signature: its drawing and its place. Null for an invisible one. */
export function signatureLook(box: PDFDict) {
  const drawing = dictAt(box, 'AP')?.get(name('N'));
  const place = rectangle(at(box, 'Rect'), box.context);
  if (!drawing || !(box.context.lookup(drawing) instanceof PDFRawStream) || !place) return null;
  // An invisible signature has a box without a size.
  return place.right > place.left && place.top > place.bottom ? { drawing, place } : null;
}

const KEPT = new Set(['Type', 'Rect', 'F', 'P', 'AP'].map(name));

/**
 * Turns signatures into plain stamps, where they are. A signature can't be valid in a file that
 * was changed, but people still expect to see it.
 */
export function stampSignatures({ catalog, pages }: OpenPdf) {
  // These vouch for the file as it was, or unlock parts of it for Adobe's own apps.
  for (const key of ['Perms', 'DSS']) catalog.delete(name(key));
  const form = dictAt(catalog, 'AcroForm');
  if (!form) return;
  form.delete(name('SigFlags'));

  const boxes = new Set<PDFDict>();
  for (const page of pages) {
    const notes = arrayAt(page.dict, 'Annots');
    for (const note of dictsIn(notes))
      if (nameAt(note, 'Subtype') === 'Widget' && isSignature(note)) boxes.add(note);
  }
  removeSignatures(arrayAt(form, 'Fields'), new Set());

  for (const page of pages) {
    const notes = arrayAt(page.dict, 'Annots');
    for (let i = (notes?.size() ?? 0) - 1; i >= 0; i--) {
      const note = notes!.lookup(i);
      if (!(note instanceof PDFDict) || !boxes.has(note)) continue;
      if (!signatureLook(note)) {
        notes!.remove(i);
        continue;
      }
      for (const key of note.keys()) if (!KEPT.has(key)) note.delete(key);
      note.set(name('Subtype'), name('Stamp'));
    }
  }
}

const dictsIn = (list: PDFArray | undefined): PDFDict[] =>
  Array.from({ length: list?.size() ?? 0 }, (_, i) => list!.lookup(i)).filter(
    (value) => value instanceof PDFDict,
  );

/** Takes signatures out of the form, and groups of fields that had nothing else in them. */
function removeSignatures(fields: PDFArray | undefined, seen: Set<PDFDict>) {
  for (let i = (fields?.size() ?? 0) - 1; i >= 0; i--) {
    const field = fields!.lookup(i);
    if (!(field instanceof PDFDict) || seen.has(field)) continue;
    seen.add(field);
    const kids = arrayAt(field, 'Kids');
    if (kids?.size() && !isSignature(field)) {
      removeSignatures(kids, seen);
      if (kids.size() === 0) fields!.remove(i);
    } else if (isSignature(field)) fields!.remove(i);
  }
}
