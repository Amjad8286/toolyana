import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  type PDFContext,
  type PDFObject,
  type PDFRef,
} from '@cantoo/pdf-lib';

/**
 * Reading PDF objects without trusting them. pdf-lib's typed lookups throw when a value has an
 * unexpected type, and files in the wild are full of those: these return undefined instead, so
 * one odd entry never costs the visitor the whole file.
 */

export const name = (text: string) => PDFName.of(text);

/** The value, with a reference followed to what it points at. */
export const at = (dict: PDFDict, key: string): PDFObject | undefined => dict.lookup(name(key));

export function dictAt(dict: PDFDict, key: string): PDFDict | undefined {
  const value = at(dict, key);
  return value instanceof PDFDict ? value : undefined;
}

export function arrayAt(dict: PDFDict, key: string): PDFArray | undefined {
  const value = at(dict, key);
  return value instanceof PDFArray ? value : undefined;
}

export function numberAt(dict: PDFDict, key: string): number | undefined {
  const value = at(dict, key);
  return value instanceof PDFNumber ? value.asNumber() : undefined;
}

/** A name without its slash: "Link" for /Link. */
export function nameAt(dict: PDFDict, key: string): string | undefined {
  const value = at(dict, key);
  return value instanceof PDFName ? value.decodeText() : undefined;
}

export const isTrue = (value: PDFObject | undefined) => value === PDFBool.True;

/** A string's bytes as text, one character for each byte: for comparing, not for showing. */
export function rawText(value: PDFObject | undefined): string | undefined {
  if (value instanceof PDFString || value instanceof PDFHexString)
    return Array.from(value.asBytes(), (byte) => String.fromCharCode(byte)).join('');
  return undefined;
}

/** An array's four numbers as left, bottom, right, top, whichever corners it lists. */
export function rectangle(value: PDFObject | undefined, context: PDFContext) {
  if (!(value instanceof PDFArray) || value.size() < 4) return undefined;
  const numbers = [0, 1, 2, 3].map((i) => {
    const entry = context.lookup(value.get(i));
    return entry instanceof PDFNumber ? entry.asNumber() : NaN;
  });
  if (numbers.some((v) => !Number.isFinite(v))) return undefined;
  const [a, b, c, d] = numbers as [number, number, number, number];
  return {
    left: Math.min(a, c),
    bottom: Math.min(b, d),
    right: Math.max(a, c),
    top: Math.max(b, d),
  };
}

/** The entries of a name tree (named destinations, attached files), in any shape it comes in. */
export function* nameTree(root: PDFDict | undefined): Generator<[string, PDFObject]> {
  const seen = new Set<PDFObject>();
  const waiting: (PDFObject | undefined)[] = [root];
  while (waiting.length > 0) {
    const node = waiting.pop();
    if (!(node instanceof PDFDict) || seen.has(node)) continue;
    seen.add(node);
    const names = arrayAt(node, 'Names');
    for (let i = 0; names && i + 1 < names.size(); i += 2) {
      const key = rawText(names.lookup(i));
      const value = names.lookup(i + 1);
      if (key !== undefined && value) yield [key, value];
    }
    const kids = arrayAt(node, 'Kids');
    for (let i = 0; kids && i < kids.size(); i++) waiting.push(kids.lookup(i));
  }
}

export type { PDFContext, PDFObject, PDFRef };
