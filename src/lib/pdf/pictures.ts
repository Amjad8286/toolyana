import {
  PDFArray,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFString,
  type PDFContext,
  type PDFDict,
  type PDFObject,
  type PDFRef,
} from '@cantoo/pdf-lib';
import type { Size } from '@/lib/image/types';
import { readJpeg } from './jpeg';
import { at, isTrue, name, nameAt, numberAt } from './objects';
import type { OpenPdf } from './open';
import { shownSizes } from './placements';
import { bmpFrom, shrink } from './samples';
import { decoded, filtersOf } from './streams';

/**
 * The pictures of a PDF that can be stored in less space, and how to put smaller ones in their
 * place. A picture's numbers are never changed into other colours, so whatever the PDF says about
 * them still holds. What isn't fully understood stays as it is.
 */

/** Colours a pixel is made of: one is grey (or a single ink), three a screen's, four printing inks. */
export type PictureKind = 'grey' | 'colour' | 'ink';

export interface PictureJob {
  kind: PictureKind;
  /** What `data` is: a JPG or BMP file, or bare numbers for inks, which no other format takes. */
  format: 'jpeg' | 'bmp' | 'samples';
  data: Uint8Array;
  size: Size;
  /** The size it needs: smaller, or the same. */
  target: Size;
}

/** Less than this and shrinking blurs a picture more than it saves. */
const WORTH_SHRINKING = 1.25;
/** A new JPG has to be this much smaller than what it takes the place of. */
const MOST_OF_JPEG = 0.9;
/** The same for a picture stored without loss: often a screenshot, which JPG makes less crisp. */
const MOST_OF_LOSSLESS = 0.5;

const KINDS = { 1: 'grey', 3: 'colour', 4: 'ink' } as const;
type Parts = keyof typeof KINDS;

interface Colours {
  parts: Parts;
  /** What the numbers mean, once a palette is out of the way. */
  space: PDFObject;
  palette?: Uint8Array;
}

const DEVICE: Record<string, Parts> = { DeviceGray: 1, DeviceRGB: 3, DeviceCMYK: 4 };
const BY_KIND: Record<string, Parts> = { CalGray: 1, Separation: 1, CalRGB: 3 };

function coloursOf(space: PDFObject | undefined, context: PDFContext): Colours | null {
  const value = context.lookup(space);
  if (!space || !value) return null;
  if (value instanceof PDFName) {
    const parts = DEVICE[value.decodeText()];
    return parts ? { parts, space } : null;
  }
  if (!(value instanceof PDFArray)) return null;
  const [kind, second] = [0, 1].map((i) => value.lookup(i));
  if (!(kind instanceof PDFName)) return null;
  switch (kind.decodeText()) {
    case 'ICCBased': {
      const parts = second instanceof PDFRawStream ? numberAt(second.dict, 'N') : undefined;
      return parts === 1 || parts === 3 || parts === 4 ? { parts, space } : null;
    }
    case 'Indexed': {
      const base = coloursOf(value.get(1), context);
      const palette = base && !base.palette && paletteOf(value, base.parts);
      return palette ? { ...base, palette } : null;
    }
    default: {
      const parts = BY_KIND[kind.decodeText()];
      return parts ? { parts, space } : null;
    }
  }
}

/** The colours of a palette, one after the other. */
function paletteOf(space: PDFArray, parts: Parts): Uint8Array | null {
  const last = space.lookup(2);
  const table = space.lookup(3);
  let bytes: Uint8Array | null = null;
  if (table instanceof PDFRawStream) bytes = decoded(table);
  else if (table instanceof PDFString || table instanceof PDFHexString) bytes = table.asBytes();
  if (!bytes || !(last instanceof PDFNumber) || !(last.asNumber() >= 0)) return null;
  const palette = new Uint8Array((Math.min(255, last.asNumber()) + 1) * parts);
  palette.set(bytes.subarray(0, palette.length));
  return palette;
}

function spread(indexes: Uint8Array, palette: Uint8Array, parts: Parts): Uint8Array {
  const samples = new Uint8Array(indexes.length * parts);
  const last = palette.length / parts - 1;
  for (let i = 0; i < indexes.length; i++) {
    const from = Math.min(indexes[i]!, last) * parts;
    for (let part = 0; part < parts; part++) samples[i * parts + part] = palette[from + part]!;
  }
  return samples;
}

const sizeOf = (dict: PDFDict): Size => ({
  width: numberAt(dict, 'Width') ?? 0,
  height: numberAt(dict, 'Height') ?? 0,
});

/** The pixels a picture needs to have `dpi` of them for every inch, where it is shown largest. */
function targetFor(size: Size, shown: Size | undefined, dpi: number): Size {
  if (!shown) return size;
  const spare = Math.min(
    size.width / ((shown.width / 72) * dpi),
    size.height / ((shown.height / 72) * dpi),
  );
  if (!(spare >= WORTH_SHRINKING) || spare === Infinity) return size;
  return {
    width: Math.max(1, Math.round(size.width / spare)),
    height: Math.max(1, Math.round(size.height / spare)),
  };
}

/** The file inside a stream whose last filter is a picture format's own: the others undone. */
export function innerFile(image: PDFRawStream): Uint8Array | null {
  const { dict, contents } = image;
  const filters = at(dict, 'Filter');
  if (!(filters instanceof PDFArray) || filters.size() === 1) return contents;
  const outer = dict.clone(dict.context);
  outer.set(name('Filter'), dict.context.obj(filters.asArray().slice(0, -1)));
  const settings = at(dict, 'DecodeParms');
  if (settings instanceof PDFArray)
    outer.set(name('DecodeParms'), dict.context.obj(settings.asArray().slice(0, -1)));
  return decoded(PDFRawStream.of(outer, contents));
}

export class Picture {
  /** Stored without loss, as far as it is known. */
  private lossless = false;
  private readonly colours: Colours | null;

  constructor(
    private readonly context: PDFContext,
    private readonly ref: PDFRef,
    private readonly image: PDFRawStream,
    private readonly shown: Size | undefined,
  ) {
    this.colours = coloursOf(image.dict.get(name('ColorSpace')), context);
  }

  /** How much space it takes now. */
  get bytes(): number {
    return this.image.contents.length;
  }

  /** What to do to make it smaller; null if it has to stay as it is. */
  job(dpi: number, mostPixels: number): PictureJob | null {
    const { dict } = this.image;
    const size = sizeOf(dict);
    if (!this.colours || !(size.width > 0 && size.height > 0)) return null;
    // A stencil; see-through by colour, which JPG would smudge; mixed with a background colour.
    if (isTrue(at(dict, 'ImageMask')) || at(dict, 'Mask') instanceof PDFArray) return null;
    const mask = at(dict, 'SMask');
    if (mask instanceof PDFRawStream && at(mask.dict, 'Matte')) return null;

    this.lossless = filtersOf(dict).at(-1) !== 'DCTDecode';
    const content = this.lossless ? this.unpacked(size, mostPixels) : this.jpeg(size, mostPixels);
    const kind = KINDS[this.colours.parts];
    return content && { kind, ...content, size, target: targetFor(size, this.shown, dpi) };
  }

  /** Takes a new JPG if it has the same kind of colours and saves enough. */
  replace(file: Uint8Array): boolean {
    const jpeg = readJpeg(file);
    const most = this.lossless ? MOST_OF_LOSSLESS : MOST_OF_JPEG;
    if (!this.colours || jpeg?.components !== this.colours.parts) return false;
    if (jpeg.data.length > this.bytes * most) return false;
    const { dict } = this.image;
    dict.set(name('Width'), PDFNumber.of(jpeg.width));
    dict.set(name('Height'), PDFNumber.of(jpeg.height));
    dict.set(name('BitsPerComponent'), PDFNumber.of(8));
    dict.set(name('ColorSpace'), this.colours.space);
    dict.set(name('Filter'), name('DCTDecode'));
    dict.delete(name('DecodeParms'));
    this.context.assign(this.ref, PDFRawStream.of(dict, jpeg.data));
    return true;
  }

  private jpeg(size: Size, mostPixels: number): Pick<PictureJob, 'format' | 'data'> | null {
    const { dict } = this.image;
    // The others are unpacked by the browser, which knows what it can take.
    if (this.colours!.parts === 4 && size.width * size.height > mostPixels) return null;
    const file = innerFile(this.image);
    const jpeg = file && readJpeg(file);
    if (!jpeg || jpeg.components !== this.colours!.parts) return null;
    if (jpeg.width !== size.width || jpeg.height !== size.height) return null;
    // The PDF can say that a JPG stores its colours in another way than its kind usually does.
    // Decoders outside a PDF reader don't know about that.
    const settings = at(dict, 'DecodeParms');
    const last = settings instanceof PDFArray ? settings.lookup(settings.size() - 1) : settings;
    const way = last && 'get' in last ? numberAt(last as PDFDict, 'ColorTransform') : undefined;
    if (jpeg.components === 3 && way === 0 && !jpeg.plainRgb) return null;
    if (jpeg.components === 4 && way === 1 && !jpeg.reversed) return null;
    return { format: 'jpeg', data: jpeg.data };
  }

  private unpacked(size: Size, mostPixels: number): Pick<PictureJob, 'format' | 'data'> | null {
    const { dict } = this.image;
    const { parts, palette } = this.colours!;
    const pixels = size.width * size.height;
    const bits = numberAt(dict, 'BitsPerComponent');
    if ((bits !== 8 && !(bits === 16 && !palette)) || pixels > mostPixels) return null;
    if (palette && at(dict, 'Decode')) return null;
    const count = pixels * (palette ? 1 : parts);
    let samples = decoded(this.image);
    if (!samples || samples.length < (count * bits) / 8) return null;
    if (bits === 16) {
      // The first byte of each pair says nearly all of it.
      const pairs = samples;
      samples = new Uint8Array(count);
      for (let i = 0; i < count; i++) samples[i] = pairs[i * 2]!;
    } else samples = samples.subarray(0, count);
    if (palette) samples = spread(samples, palette, parts);
    return parts === 4
      ? { format: 'samples', data: samples }
      : { format: 'bmp', data: bmpFrom(samples, parts, size) };
  }
}

/** Every picture in the file, with the soft mask of each that has one. */
function* images({ context }: OpenPdf): Generator<[PDFRef, PDFRawStream, PDFRawStream | null]> {
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || nameAt(object.dict, 'Subtype') !== 'Image') continue;
    const mask = at(object.dict, 'SMask');
    yield [ref, object, mask instanceof PDFRawStream ? mask : null];
  }
}

/** The pictures of a file, the largest first. */
export function picturesIn(open: OpenPdf): Picture[] {
  const sizes = shownSizes(open);
  const all = [...images(open)];
  const masks = new Set(all.map(([, , mask]) => mask));
  return all
    .filter(([, image]) => !masks.has(image))
    .sort(([, a], [, b]) => b.contents.length - a.contents.length)
    .map(([ref, image]) => new Picture(open.context, ref, image, sizes.get(image)));
}

/** Makes the masks that let part of a picture show through as small as the pictures themselves. */
export function shrinkMasks(open: OpenPdf, dpi: number) {
  const { context } = open;
  const sizes = shownSizes(open);
  const users = new Map<PDFRawStream, PDFRawStream[]>();
  for (const [, image, mask] of images(open))
    if (mask) users.set(mask, [...(users.get(mask) ?? []), image]);
  for (const [mask, pictures] of users) {
    const { dict } = mask;
    const ref = pictures[0]!.dict.get(name('SMask')) as PDFRef;
    const size = sizeOf(dict);
    if (numberAt(dict, 'BitsPerComponent') !== 8 || at(dict, 'Decode') || at(dict, 'Matte'))
      continue;
    const samples = decoded(mask);
    if (!samples || samples.length < size.width * size.height) continue;
    if (samples.every((value) => value === 255)) {
      for (const picture of pictures) picture.dict.delete(name('SMask'));
      continue;
    }
    const shown = pictures.map((picture) => sizes.get(picture));
    const largest = shown.includes(undefined)
      ? undefined
      : {
          width: Math.max(...shown.map((s) => s!.width)),
          height: Math.max(...shown.map((s) => s!.height)),
        };
    const target = targetFor(size, largest, dpi);
    if (target === size) continue;
    const small = context.flateStream(shrink(samples, 1, size, target));
    if (small.contents.length >= mask.contents.length) continue;
    dict.set(name('Width'), PDFNumber.of(target.width));
    dict.set(name('Height'), PDFNumber.of(target.height));
    dict.set(name('Filter'), name('FlateDecode'));
    dict.delete(name('DecodeParms'));
    context.assign(ref, PDFRawStream.of(dict, small.contents));
  }
}
