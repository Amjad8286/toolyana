import type { PDFDocumentProxy, PDFWorker } from 'pdfjs-dist';
import { PdfError } from './errors';
import type { PdfSource } from './protocol';

/**
 * PDF.js, which draws pages. It loads the first time a page has to be shown, from this site. Its
 * worker reads only the parts of a file it needs, so a picture of page 1 of a 300 MB file is quick
 * and takes little memory.
 */

type Library = typeof import('pdfjs-dist');

interface Running {
  library: Library;
  worker: PDFWorker;
  /** Rejects if the worker dies, which PDF.js would otherwise wait for without end. */
  lost: Promise<never>;
}

let running: Promise<Running> | undefined;

const folder = (library: Library) => `/pdfjs/${library.version}/`;

/** Starts the worker and waits for its first word: PDF.js itself gives up for good after one failure. */
async function startWorker(library: Library): Promise<Omit<Running, 'library'>> {
  const port = new Worker(`${folder(library)}pdf.worker.min.js`, {
    type: 'module',
    name: 'pdfjs-worker',
  });
  await new Promise<void>((resolve, reject) => {
    port.addEventListener('message', () => resolve(), { once: true });
    port.addEventListener('error', (event) => {
      event.preventDefault();
      reject(new PdfError('code-unavailable'));
    });
  });
  const lost = new Promise<never>((_, reject) => {
    port.addEventListener('error', () => {
      running = undefined;
      port.terminate();
      reject(new PdfError('out-of-memory'));
    });
  });
  lost.catch(() => {});
  return { worker: library.PDFWorker.create({ port }), lost };
}

function start(): Promise<Running> {
  running ??= import('pdfjs-dist/legacy/build/pdf.mjs')
    .then(async (library) => ({ library, ...(await startWorker(library)) }))
    .catch(() => {
      // Offline, or the site changed since the page loaded. The next page to draw tries again.
      running = undefined;
      throw new PdfError('code-unavailable');
    });
  return running;
}

/** How much of a file is read at once. */
const CHUNK = 256 * 1024;

export interface ShownDocument {
  document: PDFDocumentProxy;
  lost: Promise<never>;
  close: () => void;
}

/** Opens a file to draw its pages. Close it to free the memory it takes. */
export async function showDocument({ file, password }: PdfSource): Promise<ShownDocument> {
  const { library, worker, lost } = await start();
  let fail: (error: PdfError) => void;
  const unreadable = new Promise<never>((_, reject) => (fail = reject));
  unreadable.catch(() => {});

  class FileRange extends library.PDFDataRangeTransport {
    override requestDataRange(begin: number, end: number) {
      file
        .slice(begin, end)
        .arrayBuffer()
        .then(
          (bytes) => {
            try {
              this.onDataRange(begin, new Uint8Array(bytes));
            } catch {
              // The document was closed before its data came.
            }
          },
          () => fail(new PdfError('file-changed')),
        );
    }
  }

  const base = folder(library);
  const task = library.getDocument({
    range: new FileRange(file.size, null),
    rangeChunkSize: CHUNK,
    disableAutoFetch: true,
    disableStream: true,
    password,
    worker,
    verbosity: library.VerbosityLevel.ERRORS,
    cMapUrl: `${base}cmaps/`,
    iccUrl: `${base}iccs/`,
    standardFontDataUrl: `${base}standard_fonts/`,
    wasmUrl: `${base}wasm/`,
  });
  const either = Promise.race([lost, unreadable]);
  either.catch(() => {});
  try {
    const document = await Promise.race([task.promise, either]);
    return { document, lost: either, close: () => void task.destroy().catch(() => {}) };
  } catch (error) {
    void task.destroy().catch(() => {});
    throw error instanceof PdfError ? error : new PdfError('damaged');
  }
}
