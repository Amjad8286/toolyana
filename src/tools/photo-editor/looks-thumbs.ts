import { adjustPixels } from '@/lib/image/adjust';
import { DEFAULT_EDIT_SETTINGS, LOOKS, applyLook, toAdjustments } from './logic';

/** The longest side of each look's picture: sharp at twice the size its tile shows it. */
const SIDE = 200;

/**
 * Every look on a small copy of the image at `src` (a thumbnail the workspace made), as data URLs
 * by look id: WebP, which keeps transparency in a fraction of PNG's size, or PNG in browsers that
 * can't make WebP. Drawn on the page with the same pixel maths as the engine: the copy is small,
 * so all of them take a few milliseconds. Nothing leaves the browser.
 */
export async function drawLooks(src: string): Promise<Record<string, string>> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const k = Math.min(1, SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * k));
  const height = Math.max(1, Math.round(image.naturalHeight * k));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No 2D canvas');
  context.drawImage(image, 0, 0, width, height);
  const source = context.getImageData(0, 0, width, height);
  const urls: Record<string, string> = {};
  for (const look of LOOKS) {
    const pixels = new ImageData(source.data.slice(), width, height);
    const values = toAdjustments(applyLook(DEFAULT_EDIT_SETTINGS, look));
    adjustPixels(pixels.data, width, height, values, { width, height });
    context.putImageData(pixels, 0, 0);
    urls[look.id] = canvas.toDataURL('image/webp', 0.85);
  }
  // Safari counts canvas memory until a canvas is shrunk.
  canvas.width = 0;
  canvas.height = 0;
  return urls;
}
