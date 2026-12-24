import { createSurface, releaseSurface } from './canvas';
import { loadCodec } from './codecs';
import { ImageError } from './errors';
import { orientationTransform, withExifOrientation } from './orientation';
import type { ImageInfo } from './types';

/**
 * Raster decoding, in a worker or on the page. SVG never comes here: it is drawn on the page
 * through an <img> (svg.ts) and arrives as a bitmap.
 */

async function bitmapFrom(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (error) {
    // Older engines only know 'none' | 'flipY' and reject the option itself.
    if (error instanceof TypeError) return createImageBitmap(blob);
    throw error;
  }
}

let autoOrients: Promise<boolean> | undefined;

/**
 * Whether this browser turns photos upright by itself. Decodes a 2×1 JPEG marked "rotate 90°"
 * and checks whether it comes back 1×2. Asked once per page or worker.
 */
export function browserAutoOrients(): Promise<boolean> {
  autoOrients ??= (async () => {
    const surface = createSurface(2, 1);
    try {
      surface.ctx.fillRect(0, 0, 2, 1);
      const blob =
        'convertToBlob' in surface.canvas
          ? await surface.canvas.convertToBlob({ type: 'image/jpeg' })
          : await new Promise<Blob | null>((r) =>
              (surface.canvas as HTMLCanvasElement).toBlob(r, 'image/jpeg'),
            );
      if (!blob) return true;
      const rotated = withExifOrientation(new Uint8Array(await blob.arrayBuffer()), 6);
      const bitmap = await bitmapFrom(
        new Blob([rotated as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }),
      );
      const upright = bitmap.width === 1 && bitmap.height === 2;
      bitmap.close();
      return upright;
    } catch {
      return true;
    } finally {
      releaseSurface(surface);
    }
  })();
  return autoOrients;
}

/**
 * HEIC through libheif (heic-to), for browsers that can't open it themselves: everything but
 * Safari. heic-to decodes in a worker of its own and is LGPL, so it stays a separate chunk.
 */
async function decodeHeic(file: Blob): Promise<ImageBitmap> {
  if (typeof Worker === 'undefined') throw new ImageError('heic-unsupported');
  const { heicTo } = await loadCodec('heic', () => import('heic-to/csp'));
  try {
    return await heicTo({ blob: file, type: 'bitmap' });
  } catch (error) {
    if (error instanceof RangeError) throw new ImageError('out-of-memory');
    throw new ImageError('decode-failed');
  }
}

export interface Decoded {
  /** Upright. The caller closes it. */
  bitmap: ImageBitmap;
  /** The browser opened the file itself, so the page can also show the original in an <img>. */
  native: boolean;
}

/** Decodes a raster image and turns it upright. */
export async function decodeImage(file: Blob, info: ImageInfo): Promise<Decoded> {
  if (info.truncated) throw new ImageError('decode-failed');
  let bitmap: ImageBitmap;
  try {
    bitmap = await bitmapFrom(file);
  } catch (error) {
    if (error instanceof RangeError) throw new ImageError('out-of-memory');
    if (info.format !== 'heic') throw new ImageError('decode-failed');
    // libheif applies the HEIC's own rotation (irot), and HEIC orientation is always 1 here.
    return { bitmap: await decodeHeic(file), native: false };
  }
  if (info.orientation === 1 || (await browserAutoOrients())) return { bitmap, native: true };

  const t = orientationTransform(info.orientation, bitmap.width, bitmap.height);
  const surface = createSurface(t.width, t.height);
  try {
    surface.ctx.setTransform(...t.matrix);
    surface.ctx.drawImage(bitmap, 0, 0);
    return { bitmap: await createImageBitmap(surface.canvas), native: true };
  } finally {
    bitmap.close();
    releaseSurface(surface);
  }
}

/** A decoded, upright bitmap of a raster image. The caller closes it. */
export async function decodeBitmap(file: Blob, info: ImageInfo): Promise<ImageBitmap> {
  return (await decodeImage(file, info)).bitmap;
}
