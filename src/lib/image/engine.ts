import { loadCodec } from './codecs';
import { ImageError } from './errors';
import { fitWithin, isIdentityStep, outputSize, roundSize, stepSize } from './geometry';
import { LIMITS, canvasLimitFor, concurrencyFor, deviceEnvFrom, type CanvasLimit } from './limits';
import type { PipelineResult } from './pipeline';
import { CancelledError, createPool, type Pool, type Runner, type SubmitOptions } from './pool';
import type { RequestMessage, ResponseMessage, WorkerRequest, WorkerResult } from './protocol';
import { rasteriseSvg, svgScaleFor, svgSize } from './svg';
import type { ImageInfo, Notice, Operation, OutputSettings, Size } from './types';

/**
 * The page's door to the image engine: module workers when the browser has them (with
 * OffscreenCanvas in the worker), otherwise the main thread, one file at a time. Created on first
 * use, so no worker or codec loads until someone adds an image.
 */

/** A worker died (usually out of memory). Its runner is replaced. */
class WorkerCrashed extends Error {}

type ImageRunner = Runner<WorkerRequest, WorkerResult>;

/** Feature test for `new Worker(url, { type: 'module' })`: the option is read before the URL fails. */
function supportsModuleWorkers(): boolean {
  if (typeof Worker === 'undefined') return false;
  let supported = false;
  try {
    new Worker('blob://', {
      get type() {
        supported = true;
        return 'module' as const;
      },
    }).terminate();
  } catch {
    // The URL is invalid on purpose.
  }
  return supported;
}

/** The engine's own code, for the page to run when it can't use workers. */
const loadHandler = () => loadCodec('handler', () => import('./handler'));

/** SVG is drawn here on the page and travels to the worker as a bitmap. */
async function prepareSource(request: WorkerRequest): Promise<WorkerRequest> {
  if (request.type === 'caps' || request.info.format !== 'svg' || request.source) return request;
  const { size, defaulted } = svgSize(request.info);
  if (request.type === 'probe') {
    const thumb = fitWithin(size, { width: request.thumbnailSize, height: request.thumbnailSize });
    return {
      ...request,
      size,
      source: await rasteriseSvg(request.file, size, thumb, request.limit),
    };
  }
  const k = svgScaleFor(size, request.operations);
  const target = { width: size.width * k, height: size.height * k };
  if (request.type === 'process') {
    const notices: Notice[] = defaulted
      ? [...request.notices, { code: 'svg-default-size' }]
      : request.notices;
    return {
      ...request,
      notices,
      source: await rasteriseSvg(request.file, size, target, request.limit),
    };
  }
  const small = fitWithin(target, { width: request.box * 2, height: request.box * 2 });
  return { ...request, size, source: await rasteriseSvg(request.file, size, small, request.limit) };
}

type JobRequest = Extract<WorkerRequest, { type: 'process' | 'preview' }>;

/**
 * Watermarks are drawn here on the page too, which has the fonts, at the size each one gets:
 * previews at the size they are shown. The drawing code loads with the first watermark.
 */
async function drawMarks(request: JobRequest): Promise<JobRequest> {
  if (!request.operations.some((op) => op.kind === 'watermark')) return request;
  const { drawMark } = await loadCodec('mark', () => import('./mark'));
  const final = outputSize(request.size, request.operations);
  const k =
    request.type === 'preview'
      ? fitWithin(final, { width: request.box, height: request.box }).width / final.width
      : 1;
  let size = request.size;
  const operations = [];
  for (const op of request.operations) {
    const at = roundSize(size.width * k, size.height * k);
    operations.push(
      op.kind === 'watermark' && !isIdentityStep(at, op)
        ? { ...op, drawn: await drawMark(op.mark, at, request.limit) }
        : op,
    );
    size = stepSize(size, op);
  }
  return { ...request, operations };
}

async function prepare(request: WorkerRequest): Promise<WorkerRequest> {
  const prepared = await prepareSource(request);
  return prepared.type === 'process' || prepared.type === 'preview'
    ? drawMarks(prepared)
    : prepared;
}

/** The bitmaps a request hands over to the worker: they are moved, not copied. */
function transferables(request: WorkerRequest): ImageBitmap[] {
  if (request.type === 'caps') return [];
  const bitmaps = request.source ? [request.source] : [];
  if (request.type === 'probe') return bitmaps;
  for (const op of request.operations)
    if (op.kind === 'watermark' && op.drawn) bitmaps.push(op.drawn.bitmap);
  return bitmaps;
}

function createWorkerRunner(): ImageRunner {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
    name: 'image-worker',
  });
  const pending = new Map<
    number,
    {
      resolve: (r: WorkerResult) => void;
      reject: (e: unknown) => void;
      onProgress: (p: number) => void;
    }
  >();
  let seq = 0;
  const crash = () => {
    for (const p of pending.values()) p.reject(new WorkerCrashed());
    pending.clear();
  };
  worker.onmessage = (event: MessageEvent<ResponseMessage>) => {
    const message = event.data;
    const p = pending.get(message.id);
    if (!p) return;
    if ('progress' in message) {
      p.onProgress(message.progress);
    } else {
      pending.delete(message.id);
      p.resolve(message.result);
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    crash();
  };
  worker.onmessageerror = crash;
  return {
    async run(request, onProgress) {
      const prepared = await prepare(request);
      return new Promise<WorkerResult>((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject, onProgress });
        worker.postMessage(
          { id, request: prepared } satisfies RequestMessage,
          transferables(prepared),
        );
      });
    },
    terminate() {
      pending.clear();
      worker.terminate();
    },
  };
}

/**
 * Asks a worker what it can do. A worker that dies before answering may only have failed to
 * download (offline, or the site was updated since the page loaded). If the page's own copy of
 * the code can't load either, that is what the visitor is told, rather than the page carrying
 * on without workers from then on.
 */
async function checkWorkers(): Promise<boolean> {
  if (!supportsModuleWorkers()) return false;
  let runner: ImageRunner | undefined;
  try {
    runner = createWorkerRunner();
    const answer = await Promise.race([
      runner.run({ type: 'caps' }, () => {}),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 10_000)),
    ]);
    return answer.type === 'caps' && answer.ok;
  } catch (error) {
    if (error instanceof WorkerCrashed) await loadHandler();
    return false;
  } finally {
    runner?.terminate();
  }
}

function createMainThreadRunner(): ImageRunner {
  return {
    async run(request, onProgress) {
      // Yield so the page can paint and respond between files.
      await new Promise((resolve) => setTimeout(resolve, 0));
      const prepared = await prepare(request);
      const { handleRequest } = await loadHandler();
      return handleRequest(prepared, onProgress);
    },
    terminate() {
      // Main-thread work can't be stopped; the pool ignores what it returns.
    },
  };
}

function unwrap<T extends WorkerResult['type']>(
  result: WorkerResult,
  type: T,
): Extract<WorkerResult, { type: T }> {
  if (result.type === 'error') throw new ImageError(result.code, result.suggestion);
  if (result.type !== type) throw new ImageError('unknown');
  return result as Extract<WorkerResult, { type: T }>;
}

function rethrow(error: unknown): never {
  if (error instanceof WorkerCrashed) throw new ImageError('out-of-memory');
  throw error;
}

export interface ProcessJob {
  file: File;
  info: ImageInfo;
  /** The file's upright size, as probed: watermarks are drawn for it. */
  size: Size;
  operations: Operation[];
  output: OutputSettings;
  notices?: Notice[];
}

export type PreviewJob = ProcessJob;

export interface PreviewResult {
  blob: Blob;
  width: number;
  height: number;
}

type NavigatorExtras = Navigator & { deviceMemory?: number; userAgentData?: { mobile?: boolean } };

class Engine {
  private readonly env = deviceEnvFrom(navigator as NavigatorExtras);
  readonly limit: CanvasLimit = canvasLimitFor(this.env);
  private workers: Promise<boolean> | undefined;
  private pool: Promise<Pool<WorkerRequest, WorkerResult>> | undefined;
  private previewRunner: Promise<ImageRunner> | undefined;
  private previewBusy = false;
  private previewNext: {
    request: WorkerRequest;
    resolve: (r: PreviewResult | null) => void;
    reject: (e: unknown) => void;
  } | null = null;

  /**
   * Whether workers can do the work: module workers with OffscreenCanvas 2D inside. Asked once;
   * if the answer couldn't be had because the code didn't load, it is asked again next time.
   */
  private useWorkers(): Promise<boolean> {
    this.workers ??= checkWorkers().catch((error: unknown) => {
      this.workers = undefined;
      throw error;
    });
    return this.workers;
  }

  private getPool(): Promise<Pool<WorkerRequest, WorkerResult>> {
    this.pool ??= this.useWorkers().then(
      (workers) =>
        createPool({
          size: workers ? concurrencyFor(this.env) : 1,
          createRunner: workers ? createWorkerRunner : createMainThreadRunner,
          isFatal: (error) => error instanceof WorkerCrashed,
        }),
      (error: unknown) => {
        this.pool = undefined;
        throw error;
      },
    );
    return this.pool;
  }

  /** Decodes a file to learn its upright size and make its thumbnail. */
  async probe(
    id: string,
    file: File,
    info: ImageInfo,
  ): Promise<{ width: number; height: number; thumbnail: Blob; displayable: boolean }> {
    const pool = await this.getPool();
    const request: WorkerRequest = {
      type: 'probe',
      file,
      info,
      thumbnailSize: LIMITS.thumbnailSize,
      limit: this.limit,
    };
    return unwrap(await pool.submit(`probe:${id}`, request).catch(rethrow), 'probed');
  }

  async process(id: string, job: ProcessJob, options?: SubmitOptions): Promise<PipelineResult> {
    const pool = await this.getPool();
    const request: WorkerRequest = {
      type: 'process',
      file: job.file,
      info: job.info,
      size: job.size,
      operations: job.operations,
      output: job.output,
      notices: job.notices ?? [],
      thumbnailSize: LIMITS.thumbnailSize,
      limit: this.limit,
    };
    return unwrap(await pool.submit(`process:${id}`, request, options).catch(rethrow), 'done')
      .result;
  }

  /** Stops all work on a file (it was removed). */
  cancel(id: string): void {
    void this.pool?.then((pool) => {
      pool.cancel(`probe:${id}`);
      pool.cancel(`process:${id}`);
    });
  }

  cancelProcessing(ids: readonly string[]): void {
    void this.pool?.then((pool) => ids.forEach((id) => pool.cancel(`process:${id}`)));
  }

  /**
   * A small rendering of one file with the current settings. Only the latest request matters:
   * an older one still waiting resolves to null.
   */
  preview(key: string, job: PreviewJob): Promise<PreviewResult | null> {
    const request: WorkerRequest = {
      type: 'preview',
      key,
      file: job.file,
      info: job.info,
      size: job.size,
      operations: job.operations,
      output: job.output,
      box: LIMITS.previewSize,
      limit: this.limit,
    };
    return new Promise((resolve, reject) => {
      this.previewNext?.resolve(null);
      this.previewNext = { request, resolve, reject };
      void this.drainPreviews();
    });
  }

  private async drainPreviews() {
    if (this.previewBusy) return;
    this.previewBusy = true;
    try {
      while (this.previewNext) {
        const { request, resolve, reject } = this.previewNext;
        this.previewNext = null;
        let runner: ImageRunner | undefined;
        try {
          this.previewRunner ??= this.useWorkers().then((w) =>
            w ? createWorkerRunner() : createMainThreadRunner(),
          );
          runner = await this.previewRunner;
          resolve(unwrap(await runner.run(request, () => {}), 'preview'));
        } catch (error) {
          // A runner that never started, or whose worker died, is made again for the next one.
          if (!runner || error instanceof WorkerCrashed) {
            runner?.terminate();
            this.previewRunner = undefined;
          }
          reject(error instanceof WorkerCrashed ? new ImageError('out-of-memory') : error);
        }
      }
    } finally {
      this.previewBusy = false;
    }
  }
}

export { CancelledError };
export type { Engine };

let engine: Engine | undefined;

/** The engine, created on first use (in the browser only). */
export function getEngine(): Engine {
  engine ??= new Engine();
  return engine;
}
