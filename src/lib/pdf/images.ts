import {
  PDFName,
  PngEmbedder,
  decodePDFRawStream,
  type PDFContext,
  type PDFObject,
  type PDFRawStream,
  type PDFRef,
} from '@cantoo/pdf-lib';
import { orientationTransform } from '@/lib/image/orientation';
import type { Rect } from '@/lib/image/types';
import { PdfError } from './errors';
import { readJpeg, type JpegImage } from './jpeg';
import { name } from './objects';
import { readPng, type PngImage } from './png';

export interface EmbeddedImage {
  ref: PDFRef;
  /** In pixels, as it is stored: a turned photo is turned by the page that shows it. */
  width: number;
  height: number;
}

const SPACES = { 1: 'DeviceGray', 3: 'DeviceRGB', 4: 'DeviceCMYK' } as const;
const PROFILE_KINDS = { GRAY: 1, 'RGB ': 3, CMYK: 4 } as Record<string, number>;

/** How many colours a profile describes, or undefined if it is no profile at all. */
function coloursOf(profile: Uint8Array): number | undefined {
  const text = (at: number) => String.fromCharCode(...profile.subarray(at, at + 4));
  return profile.length > 128 && text(36) === 'acsp' ? PROFILE_KINDS[text(16)] : undefined;
}

/** Puts pictures into a new PDF. */
export class Pictures {
  private readonly profiles = new Map<string, PDFRef>();

  constructor(private readonly context: PDFContext) {}

  async add(bytes: Uint8Array): Promise<EmbeddedImage> {
    const jpeg = readJpeg(bytes);
    if (jpeg) return this.addJpeg(jpeg);
    const png = readPng(bytes);
    if (png) return this.addPng(png);
    throw new PdfError('image-failed');
  }

  private addJpeg({ data, width, height, components, ...jpeg }: JpegImage): EmbeddedImage {
    const image = this.context.stream(data, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: width,
      Height: height,
      BitsPerComponent: 8,
      ColorSpace: this.space(components, jpeg.profile),
      Filter: 'DCTDecode',
      ...(jpeg.reversed && { Decode: [1, 0, 1, 0, 1, 0, 1, 0] }),
      ...(jpeg.plainRgb && { DecodeParms: { ColorTransform: 0 } }),
    });
    return { ref: this.context.register(image), width, height };
  }

  private async addPng(png: PngImage): Promise<EmbeddedImage> {
    const { width, height, bits, palette } = png;
    const profile = png.profile && inflate(this.context, png.profile);
    if (!png.rows) {
      const ref = await (await PngEmbedder.for(png.file)).embedIntoContext(this.context);
      const image = this.context.lookup(ref) as PDFRawStream;
      image.dict.set(name('ColorSpace'), this.space(3, profile));
      return { ref, width, height };
    }
    const colours = png.colours === 'rgb' ? 3 : 1;
    const image = this.context.stream(png.rows, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: width,
      Height: height,
      BitsPerComponent: bits,
      ColorSpace:
        png.colours === 'palette'
          ? [name('Indexed'), this.space(3, profile), palette!.length / 3 - 1, palette!]
          : this.space(colours, profile),
      Filter: 'FlateDecode',
      // The way PNG prepares its rows for compression is one that PDF readers know.
      DecodeParms: { Predictor: 15, Colors: colours, BitsPerComponent: bits, Columns: width },
    });
    return { ref: this.context.register(image), width, height };
  }

  /** What the numbers in a picture mean: by its own profile if that fits, else plain colours. */
  private space(colours: 1 | 3 | 4, profile: Uint8Array | null): PDFObject {
    const plain = PDFName.of(SPACES[colours]);
    if (!profile || coloursOf(profile) !== colours) return plain;
    // Photos of one camera share a profile, so the file holds it once.
    const key = Array.from(profile, (byte) => String.fromCharCode(byte)).join('');
    let ref = this.profiles.get(key);
    if (!ref) {
      ref = this.context.register(
        this.context.flateStream(profile, { N: colours, Alternate: plain }),
      );
      this.profiles.set(key, ref);
    }
    return this.context.obj([name('ICCBased'), ref]);
  }
}

function inflate(context: PDFContext, data: Uint8Array): Uint8Array | null {
  try {
    return decodePDFRawStream(context.stream(data, { Filter: 'FlateDecode' })).decode();
  } catch {
    return null;
  }
}

/** The page content that draws a stored picture upright (by its EXIF orientation) in a box. */
export function drawImage(
  { width: w, height: h }: EmbeddedImage,
  orientation: number,
  box: Rect,
): string {
  const { width, height, matrix } = orientationTransform(orientation, w, h);
  const [a, b, c, d, e, f] = matrix;
  // The matrix counts pixels down from the top; a PDF measures up from the bottom, and draws
  // every picture into a square of one by one.
  const sx = box.width / width;
  const sy = box.height / height;
  const values = [
    sx * a * w,
    -sy * b * w,
    -sx * c * h,
    sy * d * h,
    box.x + sx * (c * h + e),
    box.y + sy * (height - d * h - f),
  ];
  return `q ${values.map((value) => Number(value.toFixed(4))).join(' ')} cm /Image Do Q`;
}
