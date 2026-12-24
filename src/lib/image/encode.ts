import { encodeBmp } from './bmp';
import { ImageError } from './errors';
import { FORMATS, parseHexColor } from './formats';
import type { OutputFormat } from './types';

export interface Encoders {
  /** The browser's own canvas encoder. */
  native(format: OutputFormat, quality: number): Promise<Blob>;
  /** A WASM encoder, loaded only when called. */
  wasm(format: OutputFormat, quality: number): Promise<Blob>;
  bmp(): Promise<Blob>;
}

/** Formats a canvas may be able to write. */
const NATIVE = new Set<OutputFormat>(['jpeg', 'png', 'webp']);
/** Formats with a WASM encoder to fall back on. */
const WASM = new Set<OutputFormat>(['webp']);

/**
 * Encodes with the browser when it can, and checks it really did: Safari returns a PNG when
 * asked for WebP, with no error. A wrong type falls back to WASM, or fails with encode-failed.
 */
export async function encodeWith(
  enc: Encoders,
  format: OutputFormat,
  quality: number,
): Promise<Blob> {
  if (format === 'bmp') return enc.bmp();
  if (NATIVE.has(format)) {
    const blob = await enc.native(format, quality);
    if (blob.type === FORMATS[format].mime) return blob;
  }
  if (WASM.has(format)) return enc.wasm(format, quality);
  throw new ImageError('encode-failed');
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

let webp: Promise<typeof import('@jsquash/webp/encode')> | undefined;

/** Encodes what is on `canvas`. `quality` is 0–1. */
export function encodeCanvas(
  canvas: AnyCanvas,
  ctx: AnyContext,
  format: OutputFormat,
  quality: number,
  background: string,
): Promise<Blob> {
  const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height);
  return encodeWith(
    {
      native: (f, q) => canvasToBlob(canvas, FORMATS[f].mime, q),
      wasm: async (_f, q) => {
        webp ??= import('@jsquash/webp/encode');
        const { default: encode } = await webp;
        const buffer = await encode(pixels(), { quality: Math.round(q * 100) });
        return new Blob([buffer], { type: FORMATS.webp.mime });
      },
      bmp: async () => {
        const { data } = pixels();
        const bytes = encodeBmp(data, canvas.width, canvas.height, parseHexColor(background));
        return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: FORMATS.bmp.mime });
      },
    },
    format,
    quality,
  );
}
