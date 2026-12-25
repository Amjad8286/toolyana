import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import gifenc from 'gifenc';
import { encodeBmp } from '../src/lib/image/bmp';
import { withExifOrientation } from '../src/lib/image/orientation';
import type { OutputFormat } from '../src/lib/image/types';
import { encodePngRows } from './png';

/**
 * Test images, generated (never checked in): JPEG, PNG and WebP come from a real browser's
 * canvas, the rest from small encoders here. Every picture has a red square in its stored
 * top-left corner, so orientation can be checked after processing.
 *
 * The HEIC photos are the exception: no browser or library here can write HEIC, so they are
 * checked in under e2e/assets. They were made on macOS from the generated photo-01.jpg and
 * rotated.jpg with `sips -s format heic -s formatOptions 70 <in>.jpg --out <out>.heic`, so
 * rotated.heic stores 1600 × 1200 with a 90° rotation (irot) and an Exif item.
 */

export const FIXTURES_DIR = fileURLToPath(new URL('./.fixtures/', import.meta.url));
const ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url));
/** Bump when the fixtures change, so old copies are rebuilt. */
const VERSION = '7';

export type OutFormat = OutputFormat;
export type Expected =
  { name: string; format: OutFormat; width: number; height: number } | { error: true };

type Source =
  | {
      kind: 'canvas';
      type: 'image/jpeg' | 'image/png' | 'image/webp';
      width: number;
      height: number;
      alpha?: boolean;
      orientation?: number;
      /** Grain over the gradient, so the picture compresses like a photo, not a flat graphic. */
      noise?: boolean;
      /** One flat colour in place of the gradient, so changes to it are easy to measure. */
      fill?: string;
      /** Lines of text on paper with a little grain, as a scanner sees them. */
      scan?: boolean;
    }
  | { kind: 'gif'; width: number; height: number; frames: number }
  | { kind: 'animated-webp'; width: number; height: number; frames: number }
  | { kind: 'asset'; name: string }
  /** A checked-in asset cut short: its header is whole, its picture data isn't. */
  | { kind: 'truncated-asset'; name: string }
  | { kind: 'bmp'; width: number; height: number }
  | { kind: 'large-png'; width: number; height: number }
  | { kind: 'text'; text: string }
  | { kind: 'corrupt' };

export interface Fixture {
  /** Path under FIXTURES_DIR; its last part is the name the browser sees. */
  file: string;
  source: Source;
  /** The result when resized to 800 px wide, smaller images kept as they are. */
  expect: Expected;
}

const jpeg = (width: number, height: number) =>
  ({ kind: 'canvas', type: 'image/jpeg', width, height }) as const;

/** 21 files: 20 that work, in every input format and trap, and one broken one. */
export const BATCH: Fixture[] = [
  {
    file: 'photo-01.jpg',
    source: jpeg(1600, 1200),
    expect: { name: 'photo-01-800x600.jpg', format: 'jpeg', width: 800, height: 600 },
  },
  {
    file: 'photo-02.jpg',
    source: jpeg(2000, 1500),
    expect: { name: 'photo-02-800x600.jpg', format: 'jpeg', width: 800, height: 600 },
  },
  {
    file: 'photo-03.jpg',
    source: jpeg(1000, 750),
    expect: { name: 'photo-03-800x600.jpg', format: 'jpeg', width: 800, height: 600 },
  },
  {
    file: 'photo-04.jpg',
    source: jpeg(3000, 2000),
    expect: { name: 'photo-04-800x533.jpg', format: 'jpeg', width: 800, height: 533 },
  },
  {
    file: 'photo-05.jpg',
    source: jpeg(1200, 1600),
    expect: { name: 'photo-05-800x1067.jpg', format: 'jpeg', width: 800, height: 1067 },
  },
  // Smaller than 800: kept at its size.
  {
    file: 'photo-06.jpg',
    source: jpeg(640, 480),
    expect: { name: 'photo-06-640x480.jpg', format: 'jpeg', width: 640, height: 480 },
  },
  // Already 800: nothing to resize.
  {
    file: 'photo-07.jpg',
    source: jpeg(800, 600),
    expect: { name: 'photo-07-800x600.jpg', format: 'jpeg', width: 800, height: 600 },
  },
  {
    file: 'photo-08.jpg',
    source: jpeg(4000, 3000),
    expect: { name: 'photo-08-800x600.jpg', format: 'jpeg', width: 800, height: 600 },
  },
  // Stored landscape, EXIF says turn it 90° clockwise: upright it is portrait.
  {
    file: 'rotated.jpg',
    source: { kind: 'canvas', type: 'image/jpeg', width: 1600, height: 1200, orientation: 6 },
    expect: { name: 'rotated-800x1067.jpg', format: 'jpeg', width: 800, height: 1067 },
  },
  {
    file: 'transparent.png',
    source: { kind: 'canvas', type: 'image/png', width: 1000, height: 800, alpha: true },
    expect: { name: 'transparent-800x640.png', format: 'png', width: 800, height: 640 },
  },
  // Animated GIF: first frame, saved as a still GIF.
  {
    file: 'animated.gif',
    source: { kind: 'gif', width: 400, height: 300, frames: 3 },
    expect: { name: 'animated-400x300.gif', format: 'gif', width: 400, height: 300 },
  },
  // Safari's canvas writes PNG when asked for WebP: this one must still be a real WebP.
  {
    file: 'photo.webp',
    source: { kind: 'canvas', type: 'image/webp', width: 1200, height: 900 },
    expect: { name: 'photo-800x600.webp', format: 'webp', width: 800, height: 600 },
  },
  {
    file: 'bitmap.bmp',
    source: { kind: 'bmp', width: 1000, height: 500 },
    expect: { name: 'bitmap-800x400.bmp', format: 'bmp', width: 800, height: 400 },
  },
  {
    file: 'viewbox-only.svg',
    source: {
      kind: 'text',
      text: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#2563eb"/><rect width="40" height="40" fill="#ff0000"/><circle cx="200" cy="150" r="100" fill="#fbbf24"/></svg>',
    },
    expect: { name: 'viewbox-only-400x300.png', format: 'png', width: 400, height: 300 },
  },
  // No width, height or viewBox: drawn 1,024 px square.
  {
    file: 'no-size.svg',
    source: {
      kind: 'text',
      text: '<svg xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="200" height="200" fill="#ff0000"/><circle cx="512" cy="512" r="300" fill="#10b981"/></svg>',
    },
    expect: { name: 'no-size-800x800.png', format: 'png', width: 800, height: 800 },
  },
  // A PNG named .jpg: the bytes decide, and the result gets its real extension.
  {
    file: 'really-png.jpg',
    source: { kind: 'canvas', type: 'image/png', width: 900, height: 600 },
    expect: { name: 'really-png-800x533.png', format: 'png', width: 800, height: 533 },
  },
  {
    file: 'तस्वीर.jpg',
    source: jpeg(1200, 900),
    expect: { name: 'तस्वीर-800x600.jpg', format: 'jpeg', width: 800, height: 600 },
  },
  // Same name twice: one becomes same-800x800-2.jpg.
  {
    file: 'dup-a/same.jpg',
    source: jpeg(1000, 1000),
    expect: { name: 'same-800x800.jpg', format: 'jpeg', width: 800, height: 800 },
  },
  {
    file: 'dup-b/same.jpg',
    source: jpeg(1100, 1100),
    expect: { name: 'same-800x800-2.jpg', format: 'jpeg', width: 800, height: 800 },
  },
  // 48 million pixels: shrunk in halving steps.
  {
    file: 'large.png',
    source: { kind: 'large-png', width: 8000, height: 6000 },
    expect: { name: 'large-800x600.png', format: 'png', width: 800, height: 600 },
  },
  // Starts like a JPEG, then garbage.
  { file: 'corrupt.jpg', source: { kind: 'corrupt' }, expect: { error: true } },
];

/** More test images for the compressor and converters, beyond the resizer's batch. */
export const EXTRA: { file: string; source: Source }[] = [
  {
    file: 'noisy.jpg',
    source: { kind: 'canvas', type: 'image/jpeg', width: 1200, height: 900, noise: true },
  },
  {
    file: 'noisy.png',
    source: { kind: 'canvas', type: 'image/png', width: 600, height: 400, noise: true },
  },
  {
    file: 'transparent.webp',
    source: { kind: 'canvas', type: 'image/webp', width: 800, height: 600, alpha: true },
  },
  { file: 'animated.webp', source: { kind: 'animated-webp', width: 400, height: 300, frames: 2 } },
  { file: 'photo.heic', source: { kind: 'asset', name: 'photo.heic' } },
  { file: 'rotated.heic', source: { kind: 'asset', name: 'rotated.heic' } },
  { file: 'broken.heic', source: { kind: 'truncated-asset', name: 'photo.heic' } },
  // Mid-grey, for the photo editor and the watermark: a lossless picture that is easy to measure.
  {
    file: 'grey.png',
    source: { kind: 'canvas', type: 'image/png', width: 800, height: 600, fill: '#808080' },
  },
  // A page of A4, scanned at 300 dots an inch.
  {
    file: 'scan.jpg',
    source: { kind: 'canvas', type: 'image/jpeg', width: 2480, height: 3508, scan: true },
  },
  // 72 million pixels: more than the 67 million an iPhone allows in one canvas.
  { file: 'huge.png', source: { kind: 'large-png', width: 9000, height: 8000 } },
  // A logo: a green 200 × 100 rectangle.
  {
    file: 'logo.svg',
    source: {
      kind: 'text',
      text: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><rect width="200" height="100" fill="#16a34a"/></svg>',
    },
  },
];

export const fixturePath = (file: string) => join(FIXTURES_DIR, file);

/** Draws a test picture in the browser and returns the encoded file. */
async function canvasImage(
  page: Page,
  s: Extract<Source, { kind: 'canvas' }>,
): Promise<Uint8Array> {
  const base64 = await page.evaluate(async ({ type, width, height, alpha, noise, fill, scan }) => {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;
    if (alpha) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Math.min(width, height) / 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, width, height);
    } else if (scan) {
      ctx.fillStyle = '#f6f4ee';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#17171c';
      ctx.font = '42px serif';
      const words =
        'The quick brown fox jumps over the lazy dog, invoice number 4711, 25 December. ';
      for (let y = 560; y < height - 200; y += 56)
        ctx.fillText(words.repeat(2), 200, y, width - 400);
    } else {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#0ea5e9');
      g.addColorStop(1, '#22c55e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
    const grain = noise ? 64 : scan ? 5 : 0;
    if (grain > 0) {
      // The same grain every time: a small linear congruential generator, not Math.random.
      const image = ctx.getImageData(0, 0, width, height);
      let seed = 42;
      for (let i = 0; i < image.data.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const step = Math.round(((seed >>> 25) - 64) * (grain / 64));
          image.data[i + c] = Math.max(0, Math.min(255, image.data[i + c]! + step));
        }
      }
      ctx.putImageData(image, 0, 0);
    }
    const marker = Math.round(Math.min(width, height) / 8);
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, marker, marker);
    const blob = await canvas.convertToBlob({ type, quality: 0.92 });
    if (blob.type !== type) throw new Error(`this browser wrote ${blob.type} for ${type}`);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }, s);
  const bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  return s.orientation ? withExifOrientation(bytes, s.orientation) : bytes;
}

function gif(width: number, height: number, frames: number): Uint8Array {
  const { GIFEncoder, applyPalette, quantize } = gifenc;
  const encoder = GIFEncoder();
  const colours = [
    [255, 0, 0],
    [0, 128, 255],
    [0, 200, 80],
  ];
  for (let f = 0; f < frames; f++) {
    const rgba = new Uint8Array(width * height * 4);
    const [r, g, b] = colours[f % colours.length]!;
    for (let i = 0; i < width * height; i++) rgba.set([r!, g!, b!, 255], i * 4);
    const palette = quantize(rgba, 16);
    encoder.writeFrame(applyPalette(rgba, palette), width, height, { palette, delay: 200 });
  }
  encoder.finish();
  return encoder.bytes();
}

const ascii = (b: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...b.subarray(at, at + length));

/** A RIFF chunk: four-character type, little-endian size, data, and a pad byte to an even size. */
function riffChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + data.length + (data.length % 2));
  out.set(new TextEncoder().encode(type), 0);
  new DataView(out.buffer).setUint32(4, data.length, true);
  out.set(data, 8);
  return out;
}

const u24 = (v: number) => [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff];

/** The chunks of a WebP, after its 12-byte RIFF header. */
function webpChunks(file: Uint8Array): { type: string; data: Uint8Array }[] {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks = [];
  for (let at = 12; at + 8 <= file.length;) {
    const size = view.getUint32(at + 4, true);
    chunks.push({ type: ascii(file, at, 4), data: file.subarray(at + 8, at + 8 + size) });
    at += 8 + size + (size % 2);
  }
  return chunks;
}

/**
 * An animated WebP: each frame is a still WebP from the browser's canvas, its VP8 image chunk
 * wrapped in an ANMF frame, after a VP8X header with the animation flag and an ANIM chunk. The
 * still's other chunks are left out: Chromium adds VP8X and an sRGB ICCP profile.
 */
async function animatedWebp(page: Page, width: number, height: number, frames: number) {
  const parts: Uint8Array[] = [];
  for (let f = 0; f < frames; f++) {
    const still = await canvasImage(page, {
      kind: 'canvas',
      type: 'image/webp',
      width,
      height,
      noise: f % 2 === 1,
    });
    const vp8 = webpChunks(still).find((chunk) => chunk.type === 'VP8 ');
    if (!vp8) throw new Error('expected a lossy WebP frame');
    const header = [...u24(0), ...u24(0), ...u24(width - 1), ...u24(height - 1), ...u24(200), 0];
    parts.push(riffChunk('ANMF', new Uint8Array([...header, ...riffChunk('VP8 ', vp8.data)])));
  }
  const vp8x = riffChunk(
    'VP8X',
    new Uint8Array([0x02, 0, 0, 0, ...u24(width - 1), ...u24(height - 1)]),
  );
  const anim = riffChunk('ANIM', new Uint8Array([255, 255, 255, 255, 0, 0]));
  const body = [new TextEncoder().encode('WEBP'), vp8x, anim, ...parts];
  const size = body.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(8 + size);
  out.set(new TextEncoder().encode('RIFF'), 0);
  new DataView(out.buffer).setUint32(4, size, true);
  let at = 8;
  for (const p of body) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function bmp(width: number, height: number): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  const marker = Math.round(Math.min(width, height) / 8);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const red = x < marker && y < marker;
      rgba.set(
        red
          ? [255, 0, 0, 255]
          : [Math.round((x / width) * 255), 120, Math.round((y / height) * 255), 255],
        (y * width + x) * 4,
      );
    }
  }
  return encodeBmp(rgba, width, height, [255, 255, 255]);
}

function largePng(width: number, height: number): Uint8Array {
  const marker = Math.round(Math.min(width, height) / 8);
  const band = (y: number) =>
    [
      [37, 99, 235],
      [16, 185, 129],
      [245, 158, 11],
      [124, 58, 237],
    ][Math.floor((y / height) * 4)]!;
  const rows = new Map<string, Uint8Array>();
  return encodePngRows(width, height, (y) => {
    const key = `${y < marker}-${band(y).join()}`;
    let row = rows.get(key);
    if (!row) {
      row = new Uint8Array(width * 3);
      for (let x = 0; x < width; x++)
        row.set(y < marker && x < marker ? [255, 0, 0] : band(y), x * 3);
      rows.set(key, row);
    }
    return row;
  });
}

function corrupt(): Uint8Array {
  const bytes = new Uint8Array(4096);
  bytes.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);
  for (let i = 11; i < bytes.length; i++) bytes[i] = (i * 7919) % 251;
  return bytes;
}

async function make(page: Page, source: Source): Promise<Uint8Array> {
  switch (source.kind) {
    case 'canvas':
      return canvasImage(page, source);
    case 'gif':
      return gif(source.width, source.height, source.frames);
    case 'animated-webp':
      return animatedWebp(page, source.width, source.height, source.frames);
    case 'asset':
      return new Uint8Array(await readFile(join(ASSETS_DIR, source.name)));
    case 'truncated-asset': {
      // Cut off partway through the picture, as an interrupted copy leaves a file. Decoders show
      // what they have (Safari fills the rest with black), so the engine checks the header.
      const bytes = new Uint8Array(await readFile(join(ASSETS_DIR, source.name)));
      return bytes.subarray(0, Math.round(bytes.length * 0.6));
    }
    case 'bmp':
      return bmp(source.width, source.height);
    case 'large-png':
      return largePng(source.width, source.height);
    case 'text':
      return new TextEncoder().encode(source.text);
    case 'corrupt':
      return corrupt();
  }
}

/** Writes every fixture into FIXTURES_DIR, unless this version is already there. */
export async function makeFixtures(page: Page): Promise<void> {
  const stamp = join(FIXTURES_DIR, '.version');
  if ((await readFile(stamp, 'utf8').catch(() => '')) === VERSION) return;
  await rm(FIXTURES_DIR, { recursive: true, force: true });
  for (const fixture of [...BATCH, ...EXTRA]) {
    const path = fixturePath(fixture.file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, await make(page, fixture.source));
  }
  await writeFile(stamp, VERSION);
}
