import { encodeBmp } from './bmp';
import { createSurface, drawStepped, releaseSurface } from './canvas';
import { loadCodec } from './codecs';
import { ImageError } from './errors';
import { FORMATS, parseHexColor } from './formats';
import { encodeGif } from './gif';
import { ICO_MAX, encodeIco, icoSizes } from './ico';
import type { OutputFormat, OutputSettings } from './types';

export type WasmFormat = 'jpeg' | 'webp' | 'avif';

export interface Encoders {
  /** The browser's own canvas encoder. */
  native(format: OutputFormat, quality: number): Promise<Blob>;
  /** A WASM encoder (MozJPEG, libwebp or libavif), loaded only when called. */
  wasm(format: WasmFormat, quality: number): Promise<Blob>;
  /** The smallest lossless PNG of the pixels (oxipng). */
  pngOptimized(): Promise<Blob>;
  bmp(): Promise<Blob>;
  gif(): Promise<Blob>;
  ico(): Promise<Blob>;
}

/**
 * Picks the encoder for a format. The browser's is fastest, so it goes first, and is checked:
 * Safari returns a PNG when asked for WebP, with no error. A wrong type falls back to WASM.
 * `optimize` trades speed for size: MozJPEG for JPG, oxipng for PNG.
 */
export async function encodeWith(
  enc: Encoders,
  format: OutputFormat,
  quality: number,
  optimize = false,
): Promise<Blob> {
  switch (format) {
    case 'bmp':
      return enc.bmp();
    case 'gif':
      return enc.gif();
    case 'ico':
      return enc.ico();
    case 'avif':
      return enc.wasm('avif', quality);
    case 'jpeg':
    case 'png':
    case 'webp': {
      if (optimize && format === 'jpeg') return enc.wasm('jpeg', quality);
      if (optimize && format === 'png') return enc.pngOptimized();
      const blob = await enc.native(format, quality);
      if (blob.type === FORMATS[format].mime) return blob;
      return format === 'png' ? enc.pngOptimized() : enc.wasm(format, quality);
    }
  }
}

export type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
export type AnyContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function canvasToBlob(canvas: AnyCanvas, mime: string, quality: number): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: mime, quality });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new ImageError('encode-failed'))),
      mime,
      quality,
    ),
  );
}

type WasmEncoder = (
  image: ImageData,
  quality: number,
  grey?: boolean,
) => Uint8Array | Promise<ArrayBuffer>;

/**
 * The WASM encoders: each is its own chunk with its .wasm beside it, from our own domain, fetched
 * the first time an image needs it. ./wasm loads jSquash's single-threaded builds directly. Its
 * AVIF and oxipng entry points pick multi-threaded builds, which need cross-origin isolation
 * (this site has none) and whose workers import their own parent, which stalls the build. Each
 * loader resolves once its WASM is compiled, so a failed download is reported as
 * codec-unavailable and forgotten, and the next image tries again.
 */
const wasmEncoders: Record<WasmFormat, () => Promise<WasmEncoder>> = {
  jpeg: () => loadCodec('jpeg', () => import('./wasm/jpeg').then((codec) => codec.load())),
  webp: () => loadCodec('webp', () => import('./wasm/webp').then((codec) => codec.load())),
  avif: () => loadCodec('avif', () => import('./wasm/avif').then((codec) => codec.load())),
};
const pngOptimizer = () =>
  loadCodec('oxipng', () => import('./wasm/oxipng').then((codec) => codec.load()));

/** A codec that fails while encoding fails this image only, in words people understand. */
async function guarded(encode: () => Promise<Blob>): Promise<Blob> {
  try {
    return await encode();
  } catch (error) {
    if (error instanceof ImageError || error instanceof RangeError) throw error;
    throw new ImageError('encode-failed');
  }
}

const percent = (quality: number) => Math.min(100, Math.max(1, Math.round(quality * 100)));
const blobOf = (bytes: ArrayBuffer | Uint8Array, format: OutputFormat) =>
  new Blob([bytes as ArrayBuffer], { type: FORMATS[format].mime });

/** Encodes what is on `canvas`. `quality` is 0–1. */
export function encodeCanvas(
  canvas: AnyCanvas,
  ctx: AnyContext,
  format: OutputFormat,
  quality: number,
  background: string,
  { optimize = false, grey }: Pick<OutputSettings, 'optimize' | 'grey'> = {},
): Promise<Blob> {
  const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height);
  return encodeWith(
    {
      native: (f, q) => canvasToBlob(canvas, FORMATS[f].mime, q),
      wasm: (f, q) =>
        guarded(async () => {
          const encode = await wasmEncoders[f]();
          return blobOf(await encode(pixels(), percent(q), grey), f);
        }),
      pngOptimized: () =>
        guarded(async () => {
          const optimise = await pngOptimizer();
          return blobOf(optimise(pixels()), 'png');
        }),
      bmp: async () => {
        const { data } = pixels();
        const bytes = encodeBmp(data, canvas.width, canvas.height, parseHexColor(background));
        return blobOf(bytes, 'bmp');
      },
      gif: async () => blobOf(encodeGif(pixels().data, canvas.width, canvas.height), 'gif'),
      ico: () => encodeIcon(canvas),
    },
    format,
    quality,
    optimize,
  );
}

/** An .ico holding the image at its own size and each standard size below it, as PNGs. */
async function encodeIcon(canvas: AnyCanvas): Promise<Blob> {
  const full = { width: canvas.width, height: canvas.height };
  const entries = [];
  for (const size of icoSizes(full)) {
    const surface = createSurface(size.width, size.height);
    try {
      drawStepped(
        surface.ctx,
        canvas,
        { x: 0, y: 0, ...full },
        { x: 0, y: 0, ...size },
        ICO_MAX * ICO_MAX * 4,
      );
      const png = await encodeCanvas(surface.canvas, surface.ctx, 'png', 1, '#ffffff');
      entries.push({ ...size, png: new Uint8Array(await png.arrayBuffer()) });
    } finally {
      releaseSurface(surface);
    }
  }
  return blobOf(encodeIco(entries), 'ico');
}
