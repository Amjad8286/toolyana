import {
  PDFArray,
  PDFDict,
  PDFNumber,
  PDFRawStream,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { joinBytes } from '@/lib/files/bytes';
import type { Size } from '@/lib/image/types';
import { operations, type Operation } from './content';
import { arrayAt, at, dictAt, nameAt, numberAt, rectangle } from './objects';
import { pageValue, type OpenPdf, type SourcePage } from './open';
import { decoded } from './streams';

/**
 * How large each picture is shown on its pages, which says how many pixels it needs. The page's
 * own drawing instructions tell: they are followed as a reader would, but only for sizes.
 */

/**
 * What becomes of a square of one by one: it is drawn with (a, b) and (c, d) for sides. Where it
 * stands doesn't matter here.
 */
type Shape = readonly [a: number, b: number, c: number, d: number];

const PLAIN: Shape = [1, 0, 0, 1];

/** A shape inside something that is itself drawn as `outer`. */
const within = ([a, b, c, d]: Shape, [p, q, r, s]: Shape): Shape => [
  a * p + b * r,
  a * q + b * s,
  c * p + d * r,
  c * q + d * s,
];

/** Every different shape a picture is drawn in. */
type Drawn = Map<PDFRawStream, Map<string, Shape>>;

/** Forms in forms can multiply without end. More pictures than this and the file is up to no good. */
const MOST = 500_000;
/** Real files use a handful of forms inside each other. */
const DEEPEST = 50;

class GivenUp extends Error {}

const isPicture = ({ dict }: PDFRawStream) => nameAt(dict, 'Subtype') === 'Image';

function shapeAt(dict: PDFDict, key: string): Shape {
  const matrix = arrayAt(dict, key);
  const values = [0, 1, 2, 3].map((i) => {
    const value = matrix?.lookup(i);
    return value instanceof PDFNumber ? value.asNumber() : NaN;
  });
  return values.some(Number.isNaN) ? PLAIN : (values as unknown as Shape);
}

class Follower {
  /** Pictures that are also used where their size can't be told. */
  readonly unsure = new Set<PDFRawStream>();
  private readonly doubted = new Set<PDFObject>();
  /** What a form draws, in its own measure, for each resource list it was read with. */
  private readonly forms = new Map<PDFRawStream, Map<PDFDict | undefined, Drawn>>();
  private readonly inside = new Set<PDFRawStream>();
  private left = MOST;

  constructor(private readonly context: PDFContext) {}

  /** What a page draws, in points. */
  page(page: SourcePage): Drawn {
    const unit = numberAt(page.dict, 'UserUnit') ?? 1;
    const measure: Shape = [unit, 0, 0, unit];
    const resources = this.context.lookup(pageValue(page, 'Resources'));
    const list = resources instanceof PDFDict ? resources : undefined;
    const drawn: Drawn = new Map();
    const content = this.contentOf(page);
    if (content) this.add(this.follow(content, list), measure, drawn);
    else this.doubt(list);
    for (const note of arrayAt(page.dict, 'Annots')?.asArray() ?? []) {
      const dict = this.context.lookup(note);
      if (dict instanceof PDFDict) this.annotation(dict, measure, drawn);
    }
    return drawn;
  }

  /** The page's content, whose parts are read as one. Null if part of it can't be read. */
  private contentOf(page: SourcePage): Uint8Array | null {
    const value = at(page.dict, 'Contents');
    const streams = value instanceof PDFArray ? value.asArray() : [value];
    const parts: Uint8Array[] = [];
    for (const stream of streams.map((entry) => this.context.lookup(entry))) {
      if (!(stream instanceof PDFRawStream)) continue;
      const bytes = decoded(stream);
      if (!bytes) return null;
      parts.push(bytes, Uint8Array.of(10));
    }
    return joinBytes(parts);
  }

  private follow(content: Uint8Array, resources: PDFDict | undefined): Drawn {
    const drawn: Drawn = new Map();
    const saved: Shape[] = [];
    let shape = PLAIN;
    const named = (kind: string, { operands }: Operation) => {
      const list = resources && dictAt(resources, kind);
      const wanted = operands.find((operand) => typeof operand === 'string');
      return list && wanted !== undefined ? at(list, wanted) : undefined;
    };
    for (const operation of operations(content)) {
      switch (operation.operator) {
        case 'q':
          saved.push(shape);
          break;
        case 'Q':
          shape = saved.pop() ?? shape;
          break;
        case 'cm': {
          const values = operation.operands.filter((v) => typeof v === 'number').slice(-6);
          if (values.length === 6) shape = within(values as unknown as Shape, shape);
          break;
        }
        case 'Do':
          this.object(named('XObject', operation), resources, shape, drawn);
          break;
        case 'gs': {
          // A soft mask is a drawing too.
          const state = named('ExtGState', operation);
          const mask = state instanceof PDFDict ? dictAt(state, 'SMask') : undefined;
          if (mask) this.object(at(mask, 'G'), resources, shape, drawn);
          break;
        }
        case 'scn':
        case 'SCN': {
          const pattern = named('Pattern', operation);
          // It doesn't follow what the content did to its measure so far.
          if (pattern instanceof PDFRawStream) this.form(pattern, resources, PLAIN, drawn);
          break;
        }
        case 'Tf': {
          // Letters that are drawings. Their size depends on the text, which isn't followed.
          const font = named('Font', operation);
          if (font instanceof PDFDict && nameAt(font, 'Subtype') === 'Type3') this.doubt(font);
          break;
        }
      }
    }
    return drawn;
  }

  private object(
    object: PDFObject | undefined,
    resources: PDFDict | undefined,
    shape: Shape,
    drawn: Drawn,
  ) {
    if (!(object instanceof PDFRawStream)) return;
    if (isPicture(object)) put(drawn, object, shape);
    else if (nameAt(object.dict, 'Subtype') === 'Form') this.form(object, resources, shape, drawn);
  }

  /** A form or a pattern, drawn as `shape`. In old files it takes its resources from what uses it. */
  private form(form: PDFRawStream, around: PDFDict | undefined, shape: Shape, drawn: Drawn) {
    // Readers don't go into a form that holds itself a second time either.
    if (this.inside.has(form)) return;
    const resources = dictAt(form.dict, 'Resources') ?? around;
    let lists = this.forms.get(form);
    if (!lists) this.forms.set(form, (lists = new Map()));
    let own = lists.get(resources);
    if (!own) {
      const content = this.inside.size < DEEPEST ? decoded(form) : null;
      this.inside.add(form);
      if (content) own = this.follow(content, resources);
      else {
        own = new Map();
        this.doubt(resources);
      }
      this.inside.delete(form);
      lists.set(resources, own);
    }
    this.add(own, within(shapeAt(form.dict, 'Matrix'), shape), drawn);
  }

  /** The drawings of a stamp, a comment or a form field, which are stretched to fill its place. */
  private annotation(note: PDFDict, measure: Shape, drawn: Drawn) {
    const place = rectangle(at(note, 'Rect'), this.context);
    const looks = dictAt(note, 'AP');
    for (const look of looks?.values() ?? []) {
      const value = this.context.lookup(look);
      const states = value instanceof PDFDict ? value.values() : [value];
      for (const state of states) {
        const form = this.context.lookup(state);
        if (!(form instanceof PDFRawStream)) continue;
        const box = rectangle(at(form.dict, 'BBox'), this.context);
        const [a, b, c, d] = shapeAt(form.dict, 'Matrix');
        const across = box ? box.right - box.left : 0;
        const up = box ? box.top - box.bottom : 0;
        const width = Math.abs(a) * across + Math.abs(c) * up;
        const height = Math.abs(b) * across + Math.abs(d) * up;
        if (!place || !(width > 0) || !(height > 0)) {
          this.doubt(form);
          continue;
        }
        const fitted: Shape = [
          (place.right - place.left) / width,
          0,
          0,
          (place.top - place.bottom) / height,
        ];
        this.form(form, undefined, within(fitted, measure), drawn);
      }
    }
  }

  /** Adds what a drawing holds, when the drawing itself is drawn as `outer`. */
  private add(from: Drawn, outer: Shape, to: Drawn) {
    for (const [picture, shapes] of from) {
      this.left -= shapes.size;
      if (this.left < 0) throw new GivenUp();
      for (const shape of shapes.values()) put(to, picture, within(shape, outer));
    }
  }

  /** Every picture that can be reached from here may be drawn at a size that isn't known. */
  private doubt(from: PDFObject | undefined) {
    const waiting = [from];
    while (waiting.length > 0) {
      const object = this.context.lookup(waiting.pop());
      if (!object || this.doubted.has(object)) continue;
      if (object instanceof PDFArray) waiting.push(...object.asArray());
      else if (object instanceof PDFDict) waiting.push(...object.values());
      else if (object instanceof PDFRawStream) {
        if (isPicture(object)) this.unsure.add(object);
        waiting.push(...object.dict.values());
      } else continue;
      this.doubted.add(object);
    }
  }
}

function put(drawn: Drawn, picture: PDFRawStream, shape: Shape) {
  let shapes = drawn.get(picture);
  if (!shapes) drawn.set(picture, (shapes = new Map()));
  shapes.set(shape.map((value) => value.toPrecision(3)).join(), shape);
}

/**
 * Each picture's size in points: its largest, each way, over all its uses. A picture whose size
 * can't be told, or that is never drawn, isn't in the list.
 */
export function shownSizes({ context, pages }: OpenPdf): ReadonlyMap<PDFRawStream, Size> {
  const sizes = new Map<PDFRawStream, Size>();
  const follower = new Follower(context);
  try {
    for (const page of pages) {
      for (const [picture, shapes] of follower.page(page)) {
        let { width, height } = sizes.get(picture) ?? { width: 0, height: 0 };
        for (const [a, b, c, d] of shapes.values()) {
          width = Math.max(width, Math.hypot(a, b));
          height = Math.max(height, Math.hypot(c, d));
        }
        sizes.set(picture, { width, height });
      }
    }
  } catch (error) {
    if (!(error instanceof GivenUp)) throw error;
    return new Map();
  }
  for (const picture of follower.unsure) sizes.delete(picture);
  return sizes;
}
