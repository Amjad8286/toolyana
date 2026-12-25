import type { Shrink } from './compress';
import type { PictureJob } from './pictures';

/**
 * The line between the PDF worker and the page while a file is made smaller. The worker finds the
 * pictures, but the image engine, which makes them smaller, has workers only the page can reach.
 */

/** A picture on its way to the page. As a file: bytes would take along all the memory around them. */
export type SentPicture = Omit<PictureJob, 'data'> & { file: Blob };

interface Question {
  id: number;
  picture: SentPicture;
}
interface Answer {
  id: number;
  file: Blob | null;
}

/** The worker's end. */
export function shrinkThrough(port: MessagePort): Shrink {
  const waiting = new Map<number, (file: Blob | null) => void>();
  let last = 0;
  port.onmessage = ({ data: { id, file } }: MessageEvent<Answer>) => {
    waiting.get(id)?.(file);
    waiting.delete(id);
  };
  // Nothing here holds on to the bytes once they are sent: a page of a scan can take 100 MB.
  return ({ data, ...picture }) => {
    const id = ++last;
    const file = new Blob([data as Uint8Array<ArrayBuffer>]);
    port.postMessage({ id, picture: { ...picture, file } } satisfies Question);
    return new Promise<Blob | null>((resolve) => waiting.set(id, resolve)).then(
      async (smaller) => smaller && new Uint8Array(await smaller.arrayBuffer()),
    );
  };
}

/**
 * The page's end: answers each picture with a smaller copy, or with null if it stays as it is.
 * The promise only ever fails, when a picture couldn't even be tried.
 */
export function answerPictures(
  port: MessagePort,
  shrink: (picture: SentPicture) => Promise<Blob | null>,
): Promise<never> {
  return new Promise((_, reject) => {
    port.onmessage = ({ data: { id, picture } }: MessageEvent<Question>) => {
      shrink(picture).then((file) => port.postMessage({ id, file } satisfies Answer), reject);
    };
  });
}
