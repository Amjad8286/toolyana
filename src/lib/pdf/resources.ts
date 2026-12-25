import {
  PDFArray,
  PDFDict,
  PDFRawStream,
  decodePDFRawStream,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { at, dictAt, nameAt, numberAt } from './objects';

/**
 * What a page really uses from its list of pictures, fonts and patterns. Many programs write one
 * list for the whole file and point every page at it, so a page taken out on its own would bring
 * the pictures of all the others along: a bigger file, with somebody else's data in it.
 */

/** The parts of a resource list that content picks from by name. */
const PICKED = new Set([
  'XObject',
  'Font',
  'Pattern',
  'Shading',
  'ExtGState',
  'Properties',
  'ColorSpace',
]);

/** Whitespace and the characters that start something new: a name ends before them. */
const ENDS = new Set(Array.from('\0\t\n\f\r ()<>[]{}/%', (c) => c.charCodeAt(0)));

const namesByStream = new WeakMap<PDFRawStream, ReadonlySet<string> | null>();

/**
 * Every name in a content stream, or null if it can't be read. It doesn't tell a name from the
 * same letters inside a text, so it may find too many, never too few.
 */
function namesIn(stream: PDFRawStream): ReadonlySet<string> | null {
  let names = namesByStream.get(stream);
  if (names === undefined) {
    const bytes = decoded(stream);
    names = bytes && scan(bytes);
    namesByStream.set(stream, names);
  }
  return names;
}

function decoded(stream: PDFRawStream): Uint8Array | null {
  const settings = at(stream.dict, 'DecodeParms');
  const all = settings instanceof PDFArray ? settings.asArray() : [settings];
  // pdf-lib doesn't undo predictors. They're for pictures, and all but unknown in page content.
  const predicted = all.some((value) => {
    const dict = stream.dict.context.lookup(value);
    return dict instanceof PDFDict && (numberAt(dict, 'Predictor') ?? 1) > 1;
  });
  if (predicted) return null;
  try {
    return decodePDFRawStream(stream).decode();
  } catch {
    return null;
  }
}

function scan(bytes: Uint8Array): Set<string> {
  const SLASH = 47;
  const HASH = 35;
  const names = new Set<string>();
  for (let i = bytes.indexOf(SLASH); i !== -1; i = bytes.indexOf(SLASH, i)) {
    let text = '';
    for (i++; i < bytes.length && !ENDS.has(bytes[i]!); i++) {
      // "#20" stands for the character with that number.
      const code =
        bytes[i] === HASH
          ? parseInt(String.fromCharCode(...bytes.subarray(i + 1, i + 3)), 16)
          : NaN;
      if (Number.isNaN(code)) text += String.fromCharCode(bytes[i]!);
      else {
        text += String.fromCharCode(code);
        i += 2;
      }
    }
    names.add(text);
  }
  return names;
}

interface Drawing {
  streams: PDFRawStream[];
  /** Missing in old files, where a form takes its fonts and pictures from the page. */
  resources?: PDFDict;
}

/** What has content of its own: a form, a tiling pattern, or a font whose letters are drawings. */
export function drawingOf(object: PDFObject | undefined): Drawing | null {
  if (object instanceof PDFRawStream) {
    const { dict } = object;
    const draws = nameAt(dict, 'Subtype') === 'Form' || numberAt(dict, 'PatternType') === 1;
    return draws ? { streams: [object], resources: dictAt(dict, 'Resources') } : null;
  }
  if (object instanceof PDFDict && nameAt(object, 'Subtype') === 'Type3') {
    const letters = dictAt(object, 'CharProcs')?.values() ?? [];
    return {
      streams: letters
        .map((v) => object.context.lookup(v))
        .filter((v) => v instanceof PDFRawStream),
      resources: dictAt(object, 'Resources'),
    };
  }
  return null;
}

/** What a name in the content draws, for each kind of thing it can stand for. */
function* drawnBy(resources: PDFDict, used: string): Generator<PDFObject> {
  for (const kind of ['XObject', 'Pattern', 'Font']) {
    const list = dictAt(resources, kind);
    const object = list && at(list, used);
    if (object) yield object;
  }
  const states = dictAt(resources, 'ExtGState');
  const state = states && dictAt(states, used);
  const mask = state && dictAt(state, 'SMask');
  const group = mask && at(mask, 'G');
  if (group) yield group;
}

/** The names that content takes from a resource list, or null if part of it can't be read. */
function namesUsed(streams: PDFRawStream[], resources: PDFDict): ReadonlySet<string> | null {
  const used = new Set<string>();
  const seen = new Set<PDFObject>();
  const waiting = [{ streams, resources, own: false }];
  while (waiting.length > 0) {
    const drawing = waiting.pop()!;
    for (const stream of drawing.streams) {
      const names = namesIn(stream);
      if (!names) return null;
      for (const text of names) {
        // A form with a list of its own doesn't take from this one, but a form inside it may.
        if (!drawing.own) used.add(text);
        for (const object of drawnBy(drawing.resources, text)) {
          if (seen.has(object)) continue;
          seen.add(object);
          const inner = drawingOf(object);
          if (!inner) continue;
          waiting.push({
            streams: inner.streams,
            resources: inner.resources ?? drawing.resources,
            own: !!inner.resources,
          });
        }
      }
    }
  }
  return used;
}

/** A resource list with only what the content uses; the whole list if that can't be told. */
export function usedResources(resources: PDFDict, streams: PDFRawStream[]): PDFDict {
  const used = namesUsed(streams, resources);
  if (!used) return resources;
  const { context } = resources;
  const result = PDFDict.withContext(context);
  for (const [kind, value] of resources.entries()) {
    const list = context.lookup(value);
    if (!PICKED.has(kind.decodeText()) || !(list instanceof PDFDict)) {
      result.set(kind, value);
      continue;
    }
    const kept = PDFDict.withContext(context);
    for (const [key, entry] of list.entries()) {
      const text = key.decodeText();
      // DefaultRGB and the like change what plain colours mean, without being named.
      if (used.has(text) || /^Default(Gray|RGB|CMYK)$/.test(text)) kept.set(key, entry);
    }
    result.set(kind, kept);
  }
  return result;
}
