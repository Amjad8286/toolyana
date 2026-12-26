import { CancelledError, createPool, type Pool, type Runner } from '@/lib/files/pool';
import { WorkerCrashed, checkWorkers, workerRunner } from '@/lib/files/worker';
import { concurrencyFor, deviceEnvFrom } from '@/lib/image/limits';
import type { CompressSettings } from './compress';
import { PdfError } from './errors';
import { answerPictures, type SentPicture } from './line';
import type { PdfFacts } from './open';
import type { ImagePage, PdfPart, PdfRequest, PdfResult, PdfSource, Smaller } from './protocol';

/**
 * The page's door to the PDF code, which runs in a module worker when the browser has them, and
 * otherwise on the page. Nothing loads until someone adds a file.
 */

type PdfRunner = Runner<PdfRequest, PdfResult>;

/** Reading a large PDF takes several times its size in memory, so only two are read at once. */
const AT_ONCE = 2;
/** The largest picture that is unpacked here: a page of A4 at 600 DPI, or at 400 DPI on a phone. */
const MOST_PIXELS = { computer: 36_000_000, phone: 16_000_000 };

const loadHandler = () =>
  import('./handler').catch(() => {
    throw new PdfError('code-unavailable');
  });

const createWorkerRunner = (): PdfRunner =>
  workerRunner(
    new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'pdf-worker' }),
    undefined,
    (request) => (request.type === 'compress' ? [request.port] : []),
  );

const createPageRunner = (): PdfRunner => ({
  async run(request, onProgress) {
    // Yield so the page can paint before the work starts.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { handlePdfRequest } = await loadHandler();
    return handlePdfRequest(request, onProgress);
  },
  terminate() {
    // Work on the page can't be stopped; the pool ignores what it returns.
  },
});

/** A failed job that knows which of its files it was about. */
export class PdfJobError extends PdfError {
  constructor(
    code: PdfError['code'],
    readonly item?: number,
  ) {
    super(code);
  }
}

export interface JobOptions {
  /** Stops the job, whether it is waiting or running. */
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
}

/**
 * Makes a smaller copy of a picture, or gives null if it should stay as it is. It fails only when
 * no picture can be tried, as that ends the whole job. `signal`: nobody waits for it any more.
 */
export type ShrinkPicture = (picture: SentPicture, signal: AbortSignal) => Promise<Blob | null>;

class PdfEngine {
  private pool: Promise<Pool<PdfRequest, PdfResult>> | undefined;
  private jobs = 0;

  /** Loads the code, so that it is there when it's needed, even offline. */
  prepare(): Promise<unknown> {
    return this.getPool();
  }

  /** Reads what a file is, or fails with the reason it can't be used. */
  async inspect(source: PdfSource, options?: JobOptions): Promise<PdfFacts> {
    const answer = await this.submit({ type: 'inspect', source }, options);
    if (answer.type !== 'inspected') throw new PdfError('unknown');
    return answer.facts;
  }

  /** One PDF from parts of others. */
  merge(sources: PdfSource[], parts: PdfPart[], options?: JobOptions) {
    return this.make({ type: 'merge', sources, parts }, options);
  }

  /** A PDF for each group of pages. */
  split(source: PdfSource, groups: number[][], options?: JobOptions) {
    return this.make({ type: 'split', source, groups }, options);
  }

  /** One PDF with a page for each image. */
  images(images: ImagePage[], options?: JobOptions) {
    return this.make({ type: 'images', images }, options);
  }

  /**
   * The same PDF in less space. Its pictures are made smaller by `shrink`, on the page.
   * `maxBytes`: a file that gets under this is wanted, however little was saved.
   */
  async compress(
    source: PdfSource,
    level: Pick<CompressSettings, 'dpi' | 'quality'>,
    shrink: ShrinkPicture,
    { signal, onProgress, maxBytes }: JobOptions & { maxBytes?: number } = {},
  ): Promise<Smaller> {
    const env = deviceEnvFrom(navigator);
    const settings = {
      ...level,
      atOnce: concurrencyFor(env),
      mostPixels: MOST_PIXELS[env.mobile ? 'phone' : 'computer'],
    };
    const { port1, port2 } = new MessageChannel();
    // When one side ends, for whatever reason, so does the other.
    const own = new AbortController();
    const stop = () => own.abort();
    signal?.addEventListener('abort', stop);
    if (signal?.aborted) stop();
    try {
      const answer = await Promise.race([
        answerPictures(port1, (picture) => shrink(picture, own.signal)),
        this.submit(
          { type: 'compress', source, settings, maxBytes, port: port2 },
          { signal: own.signal, onProgress },
        ),
      ]);
      if (answer.type !== 'compressed') throw new PdfError('unknown');
      return answer;
    } finally {
      stop();
      signal?.removeEventListener('abort', stop);
      port1.close();
    }
  }

  private async make(request: PdfRequest, options?: JobOptions) {
    const answer = await this.submit(request, options);
    if (answer.type !== 'made') throw new PdfError('unknown');
    return answer.files;
  }

  private async submit(request: PdfRequest, { signal, onProgress }: JobOptions = {}) {
    const pool = await this.getPool();
    if (signal?.aborted) throw new CancelledError();
    const id = `pdf-${++this.jobs}`;
    const stop = () => pool.cancel(id);
    signal?.addEventListener('abort', stop);
    try {
      const answer = await pool.submit(id, request, { onProgress });
      if (answer.type === 'error') throw new PdfJobError(answer.code, answer.item);
      return answer;
    } catch (error) {
      throw error instanceof WorkerCrashed ? new PdfError('out-of-memory') : error;
    } finally {
      signal?.removeEventListener('abort', stop);
    }
  }

  private getPool(): Promise<Pool<PdfRequest, PdfResult>> {
    this.pool ??= checkWorkers<PdfRequest, PdfResult>({
      createRunner: createWorkerRunner,
      question: { type: 'ready' },
      isYes: (answer) => answer.type === 'ready',
      loadHere: loadHandler,
    }).then(
      (workers) =>
        createPool({
          size: workers ? Math.min(AT_ONCE, concurrencyFor(deviceEnvFrom(navigator))) : 1,
          createRunner: workers ? createWorkerRunner : createPageRunner,
          isFatal: (error) => error instanceof WorkerCrashed,
        }),
      (error: unknown) => {
        // The code didn't load. The next file, or "Try again", asks again.
        this.pool = undefined;
        throw error;
      },
    );
    return this.pool;
  }
}

export { CancelledError };

let engine: PdfEngine | undefined;

/** The engine, created on first use (in the browser only). */
export function getPdfEngine(): PdfEngine {
  engine ??= new PdfEngine();
  return engine;
}
