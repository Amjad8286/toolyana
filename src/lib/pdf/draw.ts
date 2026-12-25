import { showDocument } from './pdfjs';
import type { PdfSource } from './protocol';
import { Thumbnails, type Drawer } from './thumbnails';

/** The long side of a page's small picture, in pixels: sharp at the sizes it is shown. */
const LONG_SIDE = 360;
/** A page that takes longer than this, such as a map with a million lines, does without. */
const TOO_LONG_MS = 10_000;

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('empty'))),
      'image/jpeg',
      0.85,
    ),
  );

/** Calls `stop` after a while, not counting time in a hidden tab, where browsers draw nothing. */
function timeLimit(stop: () => void): () => void {
  const expire = () => {
    if (document.hidden) timer = setTimeout(expire, TOO_LONG_MS);
    else stop();
  };
  let timer = setTimeout(expire, TOO_LONG_MS);
  return () => clearTimeout(timer);
}

async function openDrawer(source: PdfSource): Promise<Drawer> {
  const { document: pdf, lost, close } = await showDocument(source);

  async function draw(index: number): Promise<Blob> {
    let stop = () => {};
    const stopped = new Promise<never>((_, reject) => {
      stop = () => reject(new Error('too slow'));
    });
    const clear = timeLimit(() => stop());
    const canvas = document.createElement('canvas');
    try {
      const page = await Promise.race([pdf.getPage(index + 1), stopped, lost]);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: LONG_SIDE / Math.max(width, height) });
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const task = page.render({ canvas, viewport });
      task.promise.catch(() => {});
      try {
        await Promise.race([task.promise, stopped, lost]);
      } catch (error) {
        task.cancel();
        throw error;
      }
      const picture = await toJpeg(canvas);
      page.cleanup();
      return picture;
    } finally {
      clear();
      // iPhones count canvases against a small limit until they are emptied.
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  return { draw, close };
}

/** The pictures of every page shown on the site's PDF tools. */
export const thumbnails = new Thumbnails(openDrawer);
