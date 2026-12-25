/**
 * A first-in, first-out job queue over a few runners (one worker each, or the main thread). One
 * runner does one job at a time. Cancelling a running job terminates its runner; the next job
 * gets a fresh one. A failed job never stops the others.
 */

export interface Runner<Req, Res> {
  run(request: Req, onProgress: (progress: number) => void): Promise<Res>;
  terminate(): void;
}

export class CancelledError extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'CancelledError';
  }
}

export interface SubmitOptions {
  onStart?: () => void;
  onProgress?: (progress: number) => void;
}

export interface Pool<Req, Res> {
  submit(id: string, request: Req, options?: SubmitOptions): Promise<Res>;
  cancel(id: string): void;
  cancelAll(): void;
  /** Cancels everything and terminates every runner. */
  dispose(): void;
}

interface Entry<Req, Res> {
  id: string;
  request: Req;
  options: SubmitOptions;
  resolve: (value: Res) => void;
  reject: (error: unknown) => void;
}

export function createPool<Req, Res>({
  size,
  createRunner,
  isFatal = () => false,
}: {
  size: number;
  createRunner: () => Runner<Req, Res>;
  /** Errors after which a runner can't be trusted again (a crashed worker). */
  isFatal?: (error: unknown) => boolean;
}): Pool<Req, Res> {
  const queue: Entry<Req, Res>[] = [];
  const idle: Runner<Req, Res>[] = [];
  const running = new Map<string, { entry: Entry<Req, Res>; runner: Runner<Req, Res> }>();

  function pump() {
    while (queue.length > 0 && running.size < size) {
      const entry = queue.shift()!;
      const runner = idle.pop() ?? createRunner();
      running.set(entry.id, { entry, runner });
      entry.options.onStart?.();
      runner
        .run(entry.request, (p) => {
          if (running.get(entry.id)?.runner === runner) entry.options.onProgress?.(p);
        })
        .then(
          (value) => finish(entry, runner, () => entry.resolve(value), false),
          (error: unknown) => finish(entry, runner, () => entry.reject(error), isFatal(error)),
        );
    }
  }

  function finish(
    entry: Entry<Req, Res>,
    runner: Runner<Req, Res>,
    settle: () => void,
    fatal: boolean,
  ) {
    // A cancelled job's runner was terminated: whatever it says now is ignored.
    if (running.get(entry.id)?.runner !== runner) return;
    running.delete(entry.id);
    if (fatal) runner.terminate();
    else idle.push(runner);
    settle();
    pump();
  }

  function cancel(id: string) {
    const queued = queue.findIndex((e) => e.id === id);
    if (queued !== -1) {
      const [entry] = queue.splice(queued, 1);
      entry!.reject(new CancelledError());
      return;
    }
    const active = running.get(id);
    if (!active) return;
    running.delete(id);
    active.runner.terminate();
    active.entry.reject(new CancelledError());
    pump();
  }

  return {
    submit(id, request, options = {}) {
      if (running.has(id) || queue.some((e) => e.id === id))
        throw new Error(`Job ${id} is already queued`);
      return new Promise<Res>((resolve, reject) => {
        queue.push({ id, request, options, resolve, reject });
        pump();
      });
    },
    cancel,
    cancelAll() {
      for (const entry of queue.splice(0)) entry.reject(new CancelledError());
      for (const id of [...running.keys()]) cancel(id);
    },
    dispose() {
      this.cancelAll();
      for (const runner of idle.splice(0)) runner.terminate();
    },
  };
}
