import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFInvalidObject,
  PDFName,
  PDFNull,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { Form, SourceForm, type Copying } from './forms';
import { Pictures, drawImage } from './images';
import { Layers } from './layers';
import { arrayAt, at, dictAt, name, nameAt, nameTree, rawText } from './objects';
import { NO_SIZE, pageRectangle, pageTurn, pageValue, type OpenPdf, type SourcePage } from './open';
import type { PagePlan } from './paper';
import { drawingOf, usedResources } from './resources';
import { writePdf } from './write';

/** What a page says about itself. Its other entries lead to other pages, or to the whole file. */
const PAGE_KEYS = ['UserUnit', 'Group', 'Tabs', 'Dur', 'Trans', 'VP'];
const PAGE_BOXES = ['CropBox', 'BleedBox', 'TrimBox', 'ArtBox'];

/** Links into the tags for screen readers, which aren't copied, and an editor's private data. */
const LEFT_OUT = new Set(['StructParent', 'StructParents', 'PieceInfo'].map(name));
const LENGTH = name('Length');
const RESOURCES = name('Resources');
const ACTION = name('A');
const GOAL = name('Dest');
const PAGE = name('P');

/**
 * A new PDF, made of pages from other files. pdf-lib's own copyPages isn't used: it follows every
 * link, so a page taken out of a file brings the pages it links to along, hidden but readable.
 */
export class Assembly {
  private readonly pages: PDFRef[] = [];
  private readonly form = new Form();
  private readonly layers = new Layers();
  private readonly pictures: Pictures;
  private language: PDFObject | undefined;

  private constructor(private readonly doc: PDFDocument) {
    this.pictures = new Pictures(doc.context);
  }

  static async create(): Promise<Assembly> {
    return new Assembly(await PDFDocument.create({ updateMetadata: false }));
  }

  /**
   * Adds pages of a file (from 0), at the end or at the given places in the new file. All pages
   * of one file are best added at once: they share their fonts, and links between them work.
   */
  add(source: OpenPdf, pages: readonly number[], places?: readonly number[]) {
    const copier = new Copier(source, this.doc.context, this.tree, this.form, pages);
    const start = this.pages.length;
    copier.copyPages(pages).forEach((ref, i) => {
      this.pages[places?.[i] ?? start + i] = ref;
    });
    this.layers.add(source, copier.copies);
    this.language ??= at(source.catalog, 'Lang');
  }

  /** Adds a page with a JPG or PNG on it, turned upright by its EXIF orientation. */
  async addImage(bytes: Uint8Array, orientation: number, { page, image }: PagePlan) {
    const { context } = this.doc;
    const picture = await this.pictures.add(bytes);
    const content = context.stream(drawImage(picture, orientation, image));
    this.pages.push(
      context.register(
        context.obj({
          Type: 'Page',
          Parent: this.tree,
          MediaBox: [0, 0, page.width, page.height],
          Resources: { XObject: { Image: picture.ref } },
          Contents: context.register(content),
        }),
      ),
    );
  }

  private get tree() {
    return this.doc.catalog.get(name('Pages')) as PDFRef;
  }

  /** The new file, in pieces for a Blob. */
  finish(): Uint8Array<ArrayBuffer>[] {
    const { catalog, context } = this.doc;
    const Kids = this.pages.filter(Boolean);
    context.assign(this.tree, context.obj({ Type: 'Pages', Kids, Count: Kids.length }));
    const form = this.form.finish(context);
    if (form) catalog.set(name('AcroForm'), context.register(form));
    const layers = this.layers.finish(context);
    if (layers) catalog.set(name('OCProperties'), layers);
    if (this.language) catalog.set(name('Lang'), this.language);
    return writePdf(context, context.trailerInfo.Root as PDFRef);
  }
}

/** Something on top of a page: a link, a field, a note. */
interface Annotation {
  dict: PDFDict;
  from: PDFRef | null;
  ref: PDFRef;
  /** Where it leads inside the new file; null if that page isn't there, undefined if nowhere. */
  goal: PDFArray | null | undefined;
}

/** What links in a file go by, worked out once for each file. */
interface Directory {
  pages: ReadonlyMap<PDFRef, number>;
  names: ReadonlyMap<string, PDFArray>;
}

const directories = new WeakMap<OpenPdf, Directory>();

function directoryOf(source: OpenPdf): Directory {
  const known = directories.get(source);
  if (known) return known;
  const names = new Map<string, PDFArray>();
  const add = (key: string, value: PDFObject | undefined) => {
    const goal = value instanceof PDFDict ? arrayAt(value, 'D') : value;
    if (goal instanceof PDFArray) names.set(key, goal);
  };
  const old = dictAt(source.catalog, 'Dests');
  for (const [key] of old?.entries() ?? []) add(key.decodeText(), old!.lookup(key));
  const lists = dictAt(source.catalog, 'Names');
  for (const [key, value] of nameTree(lists && dictAt(lists, 'Dests'))) add(key, value);
  const directory = {
    pages: new Map(source.pages.flatMap(({ ref }, i) => (ref ? [[ref, i] as const] : []))),
    names,
  };
  directories.set(source, directory);
  return directory;
}

/** Copies pages of one file, and only what those pages show. */
class Copier implements Copying {
  /** The file's objects that came along, and what they are in the new file. */
  readonly copies = new Map<PDFRef, PDFRef>();
  private readonly waiting: PDFRef[] = [];
  /** Where each page is in the new file. A page that's there twice counts as the first one. */
  private readonly placed = new Map<number, PDFRef>();
  private readonly directory: Directory;
  private readonly fields: SourceForm;
  /** Every page comes along, so whatever the file's lists hold is needed. */
  private readonly whole: boolean;

  constructor(
    private readonly source: OpenPdf,
    private readonly to: PDFContext,
    private readonly tree: PDFRef,
    form: Form,
    pages: readonly number[],
  ) {
    this.directory = directoryOf(source);
    this.fields = new SourceForm(source, form, to, this);
    this.whole = new Set(pages).size === source.pages.length;
  }

  copyPages(pages: readonly number[]): PDFRef[] {
    const uses = new Map<number, number>();
    const slots = pages.map((index) => {
      const use = uses.get(index) ?? 0;
      uses.set(index, use + 1);
      const page = this.source.pages[index]!;
      const ref = this.to.nextRef();
      if (use === 0) {
        this.placed.set(index, ref);
        if (page.ref) this.copies.set(page.ref, ref);
      }
      return { page, use, ref };
    });
    // Pages and what's on top of them point at each other, so all get their numbers first.
    const annotations = slots.map(({ page, use }) => {
      const list = this.annotationsOf(page);
      for (const { from, ref } of list) if (from && use === 0) this.copies.set(from, ref);
      return list;
    });
    slots.forEach(({ page, use, ref }, i) => {
      this.to.assign(ref, this.page(page, ref, use, annotations[i]!));
    });
    this.fields.finish();
    this.copyWaiting();
    return slots.map(({ ref }) => ref);
  }

  private page(page: SourcePage, ref: PDFRef, use: number, annotations: Annotation[]): PDFDict {
    const { context } = this.source;
    const dict = this.to.obj({ Type: 'Page', Parent: this.tree });
    const box = (key: string, fallback?: typeof NO_SIZE) => {
      const found = pageRectangle(page, key, context) ?? fallback;
      if (found)
        dict.set(name(key), this.to.obj([found.left, found.bottom, found.right, found.top]));
    };
    box('MediaBox', NO_SIZE);
    PAGE_BOXES.forEach((key) => box(key));
    const turn = pageTurn(page, context);
    if (turn !== 0) dict.set(name('Rotate'), PDFNumber.of(turn));

    const contents = this.contentsOf(page);
    const list = pageValue(page, 'Resources');
    const resources = context.lookup(list);
    if (!(resources instanceof PDFDict)) dict.set(RESOURCES, this.to.obj({}));
    else if (this.whole) dict.set(RESOURCES, this.value(list)!);
    else {
      const streams = contents.map((content) => context.lookup(content) as PDFRawStream);
      dict.set(RESOURCES, this.value(usedResources(resources, streams))!);
    }
    if (contents.length > 0)
      dict.set(name('Contents'), this.to.obj(contents.map((content) => this.value(content)!)));

    for (const key of PAGE_KEYS) {
      const value = this.value(page.dict.get(name(key)));
      if (value) dict.set(name(key), value);
    }
    const kept = this.annotate(annotations, ref, use);
    if (kept.length > 0) dict.set(name('Annots'), this.to.obj(kept));
    return dict;
  }

  /** The page's content streams, without the gaps that broken files have. */
  private contentsOf(page: SourcePage): PDFRef[] {
    const { context } = this.source;
    const value = page.dict.get(name('Contents'));
    const found = context.lookup(value);
    return (found instanceof PDFArray ? found.asArray() : [value]).filter(
      (item) => item instanceof PDFRef && context.lookup(item) instanceof PDFRawStream,
    ) as PDFRef[];
  }

  private annotationsOf(page: SourcePage): Annotation[] {
    return (arrayAt(page.dict, 'Annots')?.asArray() ?? []).flatMap((value) => {
      const dict = this.source.context.lookup(value);
      if (!(dict instanceof PDFDict)) return [];
      const goal = this.goalOf(dict);
      if (goal === null && nameAt(dict, 'Subtype') === 'Link') return [];
      return [{ dict, goal, from: value instanceof PDFRef ? value : null, ref: this.to.nextRef() }];
    });
  }

  private annotate(annotations: Annotation[], page: PDFRef, use: number): PDFRef[] {
    // A note and its pop-up name each other: here that means the copies on this very page.
    const before = annotations.map(({ from }) => from && this.copies.get(from));
    for (const { from, ref } of annotations) if (from) this.copies.set(from, ref);

    const kept = annotations.filter((annotation) => {
      const { dict, goal, ref } = annotation;
      const without = goal === undefined ? [PAGE] : [PAGE, ACTION, GOAL];
      const copy =
        nameAt(dict, 'Subtype') === 'Widget'
          ? this.fields.widget(annotation, use, without)
          : this.dictionary(dict, without);
      if (!copy) return false;
      copy.set(PAGE, page);
      if (goal) copy.set(ACTION, this.to.obj({ S: 'GoTo', D: goal }));
      this.to.assign(ref, copy);
      return true;
    });

    annotations.forEach(({ from }, i) => {
      const first = before[i];
      if (from && first) this.copies.set(from, first);
    });
    return kept.map(({ ref }) => ref);
  }

  private goalOf(annotation: PDFDict): Annotation['goal'] {
    const action = dictAt(annotation, 'A');
    const kind = action && nameAt(action, 'S');
    // Articles, which run through many pages, and attached files stay behind.
    if (kind === 'Thread' || kind === 'GoToE') return null;
    const goal = at(annotation, 'Dest') ?? (kind === 'GoTo' ? at(action!, 'D') : undefined);
    if (!goal) return undefined;
    const key = goal instanceof PDFName ? goal.decodeText() : rawText(goal);
    const place =
      goal instanceof PDFArray ? goal : key === undefined ? null : this.directory.names.get(key);
    const page = place?.get(0);
    const index =
      page instanceof PDFRef
        ? this.directory.pages.get(page)
        : page instanceof PDFNumber
          ? page.asNumber()
          : undefined;
    const target = index === undefined ? undefined : this.placed.get(index);
    if (!place || !target) return null;
    return this.to.obj([
      target,
      ...place
        .asArray()
        .slice(1)
        .map((value) => this.value(value) ?? PDFNull),
    ]);
  }

  private copyWaiting() {
    for (let from = this.waiting.pop(); from; from = this.waiting.pop()) {
      const object = this.source.context.lookup(from);
      const copy =
        object instanceof PDFRawStream
          ? // The data itself is shared, never changed.
            PDFRawStream.of(this.dictionary(object.dict, [LENGTH], object), object.contents)
          : this.value(object);
      this.to.assign(this.copies.get(from)!, copy ?? PDFNull);
    }
  }

  value(object: PDFObject | undefined): PDFObject | undefined {
    if (object instanceof PDFRef) return this.reference(object);
    if (object instanceof PDFDict) return this.dictionary(object);
    if (object instanceof PDFArray) {
      const copy = PDFArray.withContext(this.to);
      // An empty place keeps the others where they were.
      for (const value of object.asArray()) copy.push(this.value(value) ?? PDFNull);
      return copy;
    }
    if (object instanceof PDFStream || object instanceof PDFInvalidObject) return undefined;
    // Names, numbers and texts never change, so both files can share them.
    return object;
  }

  dictionary(dict: PDFDict, without: readonly PDFName[] = [], whole: PDFObject = dict): PDFDict {
    const copy = PDFDict.withContext(this.to);
    const drawing = this.whole ? null : drawingOf(whole);
    for (const [key, value] of dict.entries()) {
      if (LEFT_OUT.has(key) || without.includes(key)) continue;
      const own =
        drawing?.resources && key === RESOURCES
          ? this.value(usedResources(drawing.resources, drawing.streams))
          : this.value(value);
      if (own) copy.set(key, own);
    }
    return copy;
  }

  private reference(from: PDFRef): PDFRef | undefined {
    const known = this.copies.get(from);
    if (known) return known;
    const object = this.source.context.lookup(from);
    if (!object || object === PDFNull || belongsToFile(object)) return undefined;
    const ref = this.to.nextRef();
    this.copies.set(from, ref);
    this.waiting.push(from);
    return ref;
  }
}

/**
 * Pages, fields and the like, which only come along by being asked for. Something that points at
 * one that didn't (a button that hides a field on another page) must not bring it in.
 */
function belongsToFile(object: PDFObject): boolean {
  if (!(object instanceof PDFDict)) return false;
  const type = nameAt(object, 'Type') ?? '';
  const has = (key: string) => object.has(name(key));
  return (
    /^(Catalog|Pages?|Annot|Struct(TreeRoot|Elem)|Thread|Bead)$/.test(type) ||
    has('FT') ||
    (has('Rect') && has('Subtype')) ||
    (has('Kids') && (has('T') || has('Count')))
  );
}
