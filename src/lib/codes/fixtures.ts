/**
 * Test helpers: read codes back with two decoders that share no code with the encoder. ZXing knows
 * every kind; jsQR knows QR codes only and is the stricter of the two. Tests only.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createCanvas, Image, loadImage, Path2D } from '@napi-rs/canvas';
import jsQR from 'jsqr';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

const wasm = readFileSync(
  createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'),
);
// Without this, the decoder would download its own file from the web.
prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });

export interface Pixels {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

/** The pixels of a PNG or an SVG, on white, drawn `width` pixels wide (a PNG's own size if left out). */
export async function pixelsOf(picture: Uint8Array | string, width?: number): Promise<Pixels> {
  const image = await loadImage(Buffer.from(picture));
  const w = width ?? image.width;
  const h = Math.round((image.height * w) / image.width);
  const ctx = createCanvas(w, h).getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(image, 0, 0, w, h);
  return { data: new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data), width: w, height: h };
}

/** What ZXing reads, as "QRCode: hello". A UPC-A comes as an EAN-13 with a zero in front. */
export async function zxing(pixels: Pixels): Promise<string[]> {
  const codes = await readBarcodes({ ...pixels, colorSpace: 'srgb' } as ImageData, {
    tryHarder: true,
  });
  return codes.map((code) => `${code.format}: ${code.text}`);
}

/** What jsQR reads. */
export const jsqr = ({ data, width, height }: Pixels): string | null =>
  jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data ?? null;

/** What code that draws in the browser needs to draw in Node. The browser tests use this file too, so
 *  stubbing them is up to the test. */
export const CANVAS_GLOBALS = {
  Path2D,
  Image,
  document: { createElement: () => createCanvas(1, 1) },
};
