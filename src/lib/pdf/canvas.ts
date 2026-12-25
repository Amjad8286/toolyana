import { PdfError } from './errors';

/** What is on a canvas, as a file. `quality` is 0 to 1, for JPG. */
export const saveCanvas = (
  canvas: HTMLCanvasElement,
  type: 'image/jpeg' | 'image/png',
  quality?: number,
) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      // Browsers give nothing, and no reason, when they can't find the memory.
      (blob) => (blob ? resolve(blob) : reject(new PdfError('out-of-memory'))),
      type,
      quality,
    ),
  );

/** iPhones count canvases against a small limit until they are emptied. */
export function emptyCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}
