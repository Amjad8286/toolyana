import { createSurface, releaseSurface } from './canvas';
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

/** A decoded, upright bitmap of a raster image. The caller closes it. */
export async function decodeBitmap(file: Blob, info: ImageInfo): Promise<ImageBitmap> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await bitmapFrom(file);
  } catch (error) {
    if (error instanceof RangeError) throw new ImageError('out-of-memory');
    throw new ImageError(info.format === 'heic' ? 'heic-unsupported' : 'decode-failed');
  }
  if (info.orientation === 1 || (await browserAutoOrients())) return bitmap;

  const t = orientationTransform(info.orientation, bitmap.width, bitmap.height);
  const surface = createSurface(t.width, t.height);
  try {
    surface.ctx.setTransform(...t.matrix);
    surface.ctx.drawImage(bitmap, 0, 0);
    return await createImageBitmap(surface.canvas);
  } finally {
    bitmap.close();
    releaseSurface(surface);
  }
}
