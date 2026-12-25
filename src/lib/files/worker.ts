import type { Runner } from './pool';

/**
 * What the image and the PDF engine share about workers: telling whether they can be used, a pool
 * runner around one, and the worker's own side of the conversation.
 */

/** A worker died (usually out of memory). Its runner is replaced. */
export class WorkerCrashed extends Error {}

interface RequestMessage<Req> {
  id: number;
  request: Req;
}

type ResponseMessage<Res> = { id: number; progress: number } | { id: number; result: Res };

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

/** A runner around a worker. `transfer` lists what a request hands over: moved, not copied. */
export function workerRunner<Req, Res>(
  worker: Worker,
  prepare: (request: Req) => Promise<Req> | Req = (request) => request,
  transfer: (request: Req) => Transferable[] = () => [],
): Runner<Req, Res> {
  const pending = new Map<
    number,
    {
      resolve: (r: Res) => void;
      reject: (e: unknown) => void;
      onProgress: (p: number) => void;
    }
  >();
  let seq = 0;
  const crash = () => {
    for (const p of pending.values()) p.reject(new WorkerCrashed());
    pending.clear();
  };
  worker.onmessage = (event: MessageEvent<ResponseMessage<Res>>) => {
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
      return new Promise<Res>((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject, onProgress });
        worker.postMessage(
          { id, request: prepared } satisfies RequestMessage<Req>,
          transfer(prepared),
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
 * the code (`loadHere`) can't load either, that is what the visitor is told, rather than the page
 * carrying on without workers from then on.
 */
export async function checkWorkers<Req, Res>(options: {
  createRunner: () => Runner<Req, Res>;
  question: Req;
  isYes: (answer: Res) => boolean;
  loadHere: () => Promise<unknown>;
}): Promise<boolean> {
  if (!supportsModuleWorkers()) return false;
  let runner: Runner<Req, Res> | undefined;
  try {
    runner = options.createRunner();
    const answer = await Promise.race([
      runner.run(options.question, () => {}),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 10_000)),
    ]);
    return options.isYes(answer);
  } catch (error) {
    if (error instanceof WorkerCrashed) await options.loadHere();
    return false;
  } finally {
    runner?.terminate();
  }
}

/** The worker's side: answers each request. The pool sees to it that they come one at a time. */
export function serve<Req, Res>(
  handle: (request: Req, onProgress: (progress: number) => void) => Promise<Res>,
) {
  const scope = self as unknown as {
    postMessage(message: ResponseMessage<Res>): void;
    onmessage: ((event: MessageEvent<RequestMessage<Req>>) => void) | null;
  };
  scope.onmessage = ({ data: { id, request } }) => {
    void handle(request, (progress) => scope.postMessage({ id, progress })).then((result) =>
      scope.postMessage({ id, result }),
    );
  };
}
