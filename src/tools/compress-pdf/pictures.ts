import { getEngine } from '@/lib/image/engine';
import { ImageError } from '@/lib/image/errors';
import type { Operation } from '@/lib/image/types';
import type { ShrinkPicture } from '@/lib/pdf/engine';
import { PdfError } from '@/lib/pdf/errors';
import { bmpFrom } from '@/lib/pdf/samples';

/** Making the pictures of a PDF smaller, in the image engine's workers. Browser only. */

/** Pictures keep their see-through parts apart from them, so nothing ever shows this. */
const WHITE = '#ffffff';

let last = 0;

/** Saves pictures as JPGs of the size they need, at a quality of 1 to 100. */
export const shrinkPicture =
  (quality: number): ShrinkPicture =>
  async ({ kind, format, file, size, target }, signal) => {
    const id = `pdf-picture-${++last}`;
    const type = format === 'bmp' ? 'bmp' : 'jpeg';
    const same = size.width === target.width && size.height === target.height;
    const operations: Operation[] = same
      ? []
      : [{ kind: 'resize', ...target, fit: 'stretch', barColor: WHITE }];
    const stop = () => getEngine().cancelProcessing([id]);
    signal.addEventListener('abort', stop);
    try {
      const { blob, keptOriginal } = await getEngine().process(id, {
        file: new File([file], id, { type: `image/${type}` }),
        // The PDF says how a picture is turned, and this copy holds no other word about it.
        info: { format: type, orientation: 1, animated: false, hasExif: false, hasGps: false },
        size,
        operations,
        output: {
          format: 'jpeg',
          quality: quality / 100,
          background: WHITE,
          optimize: true,
          grey: kind === 'grey',
        },
        thumbnail: false,
      });
      return keptOriginal ? null : blob;
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
      if (error.code === 'codec-unavailable') throw new PdfError('code-unavailable');
      // One that this device can't open stays as it is. The others still get smaller.
      return null;
    } finally {
      signal.removeEventListener('abort', stop);
    }
  };

let prepared: Promise<unknown> | undefined;

/**
 * Loads what making pictures smaller needs, by doing it once, with a single dot. It is there by
 * the time the files are chosen, even if the connection goes.
 */
export function prepareShrinking(): Promise<unknown> {
  const dot = { width: 1, height: 1 };
  const file = new Blob([bmpFrom(Uint8Array.of(255), 1, dot)]);
  prepared ??= shrinkPicture(50)(
    { kind: 'grey', format: 'bmp', file, size: dot, target: dot },
    new AbortController().signal,
  ).catch(() => {
    prepared = undefined;
  });
  return prepared;
}
