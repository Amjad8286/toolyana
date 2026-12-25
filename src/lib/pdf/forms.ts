import {
  PDFDict,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFString,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { arrayAt, at, dictAt, isTrue, name, nameAt, numberAt, rawText, rectangle } from './objects';
import type { OpenPdf } from './open';

/** What fields need from the page copier. */
export interface Copying {
  dictionary(dict: PDFDict, without?: readonly PDFName[]): PDFDict;
  value(object: PDFObject | undefined): PDFObject | undefined;
}

const PARENT = name('Parent');
const KIDS = name('Kids');
const PAGE = name('P');
const LOOK = name('DA');

/** How far up a field's settings may sit. Real forms use a handful; a loop would never end. */
const DEEPEST = 50;
const PRINTED = 4;

/** A field's own value, or the one it takes from the field it belongs to. */
function inherited(field: PDFDict, key: string): PDFObject | undefined {
  let dict: PDFDict | undefined = field;
  for (let i = 0; dict && i < DEEPEST; i++) {
    const value = at(dict, key);
    if (value) return value;
    dict = dictAt(dict, 'Parent');
  }
  return undefined;
}

const textOf = (value: PDFObject | undefined) =>
  value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : undefined;

/** The new file's form, put together from the fields on the pages that were taken. */
export class Form {
  private readonly names = new Set<string>();
  private readonly fields: PDFRef[] = [];
  private readonly order: PDFRef[] = [];
  /** The fonts for typing into fields, by the names the fields use for them. */
  private readonly fonts = new Map<string, { font: PDFObject; looks: string }>();
  private redraw = false;

  /** A name nobody has yet: two fields with one name would share one value. */
  claimName(wanted: string): string {
    let free = wanted;
    for (let i = 2; this.names.has(free); i++) free = `${wanted}_${i}`;
    this.names.add(free);
    return free;
  }

  /** Adds a font under its name, or under a new one if a different font has it. */
  claimFont(wanted: string, looks: string, font: () => PDFObject | undefined): string {
    let free = wanted;
    for (let i = 2; this.fonts.has(free); i++) {
      if (this.fonts.get(free)!.looks === looks) return free;
      free = `${wanted}_${i}`;
    }
    const copy = font();
    if (copy) this.fonts.set(free, { font: copy, looks });
    return free;
  }

  addField(ref: PDFRef, redraw: boolean) {
    this.fields.push(ref);
    // The file has fields without a picture of their value, so readers have to draw them.
    this.redraw ||= redraw;
  }

  addToOrder(refs: PDFRef[]) {
    this.order.push(...refs);
  }

  finish(to: PDFContext): PDFDict | undefined {
    if (this.fields.length === 0) return undefined;
    const form = to.obj({ Fields: this.fields });
    if (this.fonts.size > 0) {
      const fonts = to.obj({});
      for (const [key, { font }] of this.fonts) fonts.set(name(key), font);
      form.set(name('DR'), to.obj({ Font: fonts }));
    }
    if (this.order.length > 0) form.set(name('CO'), to.obj(this.order));
    if (this.redraw) form.set(name('NeedAppearances'), to.obj(true));
    return form;
  }
}

interface FieldCopy {
  ref: PDFRef;
  dict: PDFDict;
  /** The copied parts, with where they stood in the original. */
  kids: { ref: PDFRef; place: number }[];
  places: PDFObject[];
}

/** What was copied for one use of a page: a page that's used twice gets fields of its own. */
interface FieldSet {
  names: Map<string, string>;
  fields: Map<PDFRef, FieldCopy>;
  widgets: Map<PDFRef, PDFRef>;
}

/** The fields of one file, on their way into the new one. */
export class SourceForm {
  private readonly settings: PDFDict | undefined;
  private readonly sets: FieldSet[] = [];
  private readonly fontNames = new Map<string, string>();

  constructor(
    private readonly source: OpenPdf,
    private readonly form: Form,
    private readonly to: PDFContext,
    private readonly copy: Copying,
  ) {
    this.settings = dictAt(source.catalog, 'AcroForm');
  }

  /**
   * The copy of a field's box on a page, for the given use of that page. A signature becomes a
   * plain stamp: it can't be valid in another file, but people still expect to see it. Undefined
   * if nothing of it shows.
   */
  widget(
    { dict: old, from, ref }: { dict: PDFDict; from: PDFRef | null; ref: PDFRef },
    use: number,
    without: readonly PDFName[],
  ): PDFDict | undefined {
    if (inherited(old, 'FT') === name('Sig') && inherited(old, 'V') instanceof PDFDict)
      return this.stamp(old);

    const dict = this.copy.dictionary(old, [...without, PARENT]);
    if (!this.settings) return dict;
    const set = (this.sets[use] ??= { names: new Map(), fields: new Map(), widgets: new Map() });
    if (from) set.widgets.set(from, ref);
    this.connect({ old, dict, from, ref }, set, 0);
    return dict;
  }

  /** To call when all pages are in: only then is it known which parts each field still has. */
  finish() {
    const order = this.settings && arrayAt(this.settings, 'CO');
    for (const { fields, widgets } of this.sets.filter(Boolean)) {
      for (const { ref, dict, kids } of fields.values()) {
        kids.sort((a, b) => a.place - b.place);
        dict.set(KIDS, this.to.obj(kids.map((kid) => kid.ref)));
        this.to.assign(ref, dict);
      }
      this.form.addToOrder(
        (order?.asArray() ?? []).flatMap((field) =>
          field instanceof PDFRef ? (widgets.get(field) ?? fields.get(field)?.ref ?? []) : [],
        ),
      );
    }
  }

  /** Puts a copy where it belongs: under a copy of its parent, or at the top of the form. */
  private connect(
    part: { old: PDFDict; dict: PDFDict; from: PDFRef | null; ref: PDFRef },
    set: FieldSet,
    depth: number,
  ) {
    const { old, dict, from, ref } = part;
    const parent = old.get(PARENT);
    if (
      depth < DEEPEST &&
      parent instanceof PDFRef &&
      this.source.context.lookup(parent) instanceof PDFDict
    ) {
      const field = this.field(parent, set, depth + 1);
      const place = from ? field.places.indexOf(from) : -1;
      field.kids.push({ ref, place: place < 0 ? Infinity : place });
      dict.set(PARENT, field.ref);
    } else this.addToTop(dict, ref, set);
    this.renameFont(dict);
  }

  private field(from: PDFRef, set: FieldSet, depth: number): FieldCopy {
    const known = set.fields.get(from);
    if (known) return known;
    const old = this.source.context.lookup(from) as PDFDict;
    const field: FieldCopy = {
      ref: this.to.nextRef(),
      dict: this.copy.dictionary(old, [PARENT, KIDS, PAGE]),
      kids: [],
      places: arrayAt(old, 'Kids')?.asArray() ?? [],
    };
    set.fields.set(from, field);
    this.connect({ old, dict: field.dict, from, ref: field.ref }, set, depth);
    return field;
  }

  private addToTop(dict: PDFDict, ref: PDFRef, set: FieldSet) {
    const wanted = textOf(at(dict, 'T'));
    if (wanted !== undefined) {
      // Boxes of one file that share a name are one field, and stay one.
      const free = set.names.get(wanted) ?? this.form.claimName(wanted);
      set.names.set(wanted, free);
      if (free !== wanted) dict.set(name('T'), PDFHexString.fromText(free));
    }
    // What the file set for its whole form goes to each field, as the new form is shared.
    for (const key of ['DA', 'Q']) {
      const value = at(this.settings!, key);
      if (value && !dict.has(name(key))) dict.set(name(key), value);
    }
    this.form.addField(ref, isTrue(at(this.settings!, 'NeedAppearances')));
  }

  /** Brings along the font a field is typed in ("/Helv 12 Tf"), and uses the name it gets. */
  private renameFont(dict: PDFDict) {
    const look = rawText(at(dict, 'DA'));
    if (look === undefined) return;
    const renamed = look.replace(
      /\/([^\s/()<>[\]{}%]+)(?=\s+[-+.\d]+\s+Tf)/g,
      (_, font: string) => `/${this.fontName(font)}`,
    );
    if (renamed !== look)
      dict.set(LOOK, PDFHexString.fromBytes(Uint8Array.from(renamed, (c) => c.charCodeAt(0))));
  }

  private fontName(wanted: string): string {
    let known = this.fontNames.get(wanted);
    if (known === undefined) {
      const resources = this.settings && dictAt(this.settings, 'DR');
      const fonts = resources && dictAt(resources, 'Font');
      const font = fonts && dictAt(fonts, wanted);
      known = font
        ? this.form.claimFont(
            wanted,
            `${nameAt(font, 'BaseFont')} ${nameAt(font, 'Encoding')}`,
            () => this.copy.value(fonts.get(name(wanted))),
          )
        : wanted;
      this.fontNames.set(wanted, known);
    }
    return known;
  }

  private stamp(old: PDFDict): PDFDict | undefined {
    const { context } = this.source;
    const drawing = dictAt(old, 'AP')?.get(name('N'));
    const box = rectangle(at(old, 'Rect'), context);
    if (!(context.lookup(drawing) instanceof PDFRawStream) || !box) return undefined;
    // An invisible signature has a box without a size.
    if (box.right <= box.left || box.top <= box.bottom) return undefined;
    return this.to.obj({
      Type: 'Annot',
      Subtype: 'Stamp',
      Rect: [box.left, box.bottom, box.right, box.top],
      F: numberAt(old, 'F') ?? PRINTED,
      AP: { N: this.copy.value(drawing)! },
    });
  }
}
