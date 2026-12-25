import { CancelledError, createPool, type Pool, type Runner } from '@/lib/files/pool';
import { WorkerCrashed, checkWorkers, workerRunner } from '@/lib/files/worker';
import { concurrencyFor, deviceEnvFrom } from '@/lib/image/limits';
import { PdfError } from './errors';
import type { PdfFacts } from './open';
import type { ImagePage, PdfPart, PdfRequest, PdfResult, PdfSource } from './protocol';

/**
 * The page's door to the PDF code, which runs in a module worker when the browser has them, and
 * otherwise on the page. Nothing loads until someone adds a file.
 */

type PdfRunner = Runner<PdfRequest, PdfResult>;

/** Reading a large PDF takes several times its size in memory, so only two are read at once. */
const AT_ONCE = 2;

const loadHandler = () =>
  import('./handler').catch(() => {
    throw new PdfError('code-unavailable');
  });

const createWorkerRunner = (): PdfRunner =>
  workerRunner(
    new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'pdf-worker' }),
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
