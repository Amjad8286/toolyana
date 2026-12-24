import { describe, expect, it } from 'vitest';
import { CancelledError, createPool, type Runner } from './pool';

interface Call {
  req: string;
  resolve: (value: string) => void;
  reject: (error: unknown) => void;
  progress: (p: number) => void;
}

/** Runners whose jobs finish only when the test says so. */
function fakeRunners() {
  const calls: Call[] = [];
  let created = 0;
  let terminated = 0;
  const createRunner = (): Runner<string, string> => {
    created++;
    return {
      run: (req, onProgress) =>
        new Promise<string>((resolve, reject) => {
          calls.push({ req, resolve, reject, progress: onProgress });
        }),
      terminate: () => {
        terminated++;
      },
    };
  };
  return {
    calls,
    createRunner,
    get created() {
      return created;
    },
    get terminated() {
      return terminated;
    },
  };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createPool', () => {
  it('never runs more jobs than its size, in the order they were added', async () => {
    const f = fakeRunners();
    const pool = createPool({ size: 2, createRunner: f.createRunner });
    const results = ['a', 'b', 'c', 'd'].map((id) => pool.submit(id, id));
    expect(f.calls.map((c) => c.req)).toEqual(['a', 'b']);
    f.calls[0]!.resolve('A');
    await tick();
    expect(f.calls.map((c) => c.req)).toEqual(['a', 'b', 'c']);
    f.calls[1]!.resolve('B');
    f.calls[2]!.resolve('C');
    await tick();
    f.calls[3]!.resolve('D');
    expect(await Promise.all(results)).toEqual(['A', 'B', 'C', 'D']);
    expect(f.created).toBe(2);
  });

  it('keeps going when one job fails', async () => {
    const f = fakeRunners();
    const pool = createPool({ size: 1, createRunner: f.createRunner });
    const bad = pool.submit('bad', 'bad');
    const good = pool.submit('good', 'good');
    f.calls[0]!.reject(new Error('corrupt'));
    await expect(bad).rejects.toThrow('corrupt');
    await tick();
    f.calls[1]!.resolve('ok');
    await expect(good).resolves.toBe('ok');
  });

  it('reports progress and the start of each job', async () => {
    const f = fakeRunners();
    const pool = createPool({ size: 1, createRunner: f.createRunner });
    const seen: string[] = [];
    void pool.submit('a', 'a', {
      onStart: () => seen.push('start'),
      onProgress: (p) => seen.push(`p${p}`),
    });
    f.calls[0]!.progress(0.5);
    expect(seen).toEqual(['start', 'p0.5']);
  });

  it('never starts a job cancelled while queued', async () => {
    const f = fakeRunners();
    const pool = createPool({ size: 1, createRunner: f.createRunner });
    void pool.submit('a', 'a');
    const queued = pool.submit('b', 'b');
    pool.cancel('b');
    await expect(queued).rejects.toBeInstanceOf(CancelledError);
    f.calls[0]!.resolve('A');
    await tick();
    expect(f.calls.map((c) => c.req)).toEqual(['a']);
  });

  it('terminates the runner of a cancelled job and gives the next job a new one', async () => {
    const f = fakeRunners();
    const pool = createPool({ size: 1, createRunner: f.createRunner });
    const running = pool.submit('a', 'a');
    const next = pool.submit('b', 'b');
    pool.cancel('a');
    await expect(running).rejects.toBeInstanceOf(CancelledError);
    expect(f.terminated).toBe(1);
    await tick();
    expect(f.calls.map((c) => c.req)).toEqual(['a', 'b']);
    expect(f.created).toBe(2);
    // A late answer from the terminated runner changes nothing.
    f.calls[0]!.resolve('late');
    f.calls[1]!.resolve('B');
    await expect(next).resolves.toBe('B');
  });

  it('cancels everything at once', async () => {
    const f = fakeRunners();
    const pool = createPool({ size: 2, createRunner: f.createRunner });
    const all = ['a', 'b', 'c'].map((id) => pool.submit(id, id));
    pool.cancelAll();
    for (const p of all) await expect(p).rejects.toBeInstanceOf(CancelledError);
    expect(f.terminated).toBe(2);
    await tick();
    expect(f.calls).toHaveLength(2);
  });

  it('replaces a runner after a fatal error such as a crashed worker', async () => {
    const f = fakeRunners();
    const pool = createPool({
      size: 1,
      createRunner: f.createRunner,
      isFatal: (e) => e instanceof Error && e.message === 'crash',
    });
    const a = pool.submit('a', 'a');
    const b = pool.submit('b', 'b');
    f.calls[0]!.reject(new Error('crash'));
    await expect(a).rejects.toThrow('crash');
    await tick();
    expect(f.terminated).toBe(1);
    expect(f.created).toBe(2);
    f.calls[1]!.resolve('B');
    await expect(b).resolves.toBe('B');
  });

  it('refuses a second job with the same id', () => {
    const f = fakeRunners();
    const pool = createPool({ size: 1, createRunner: f.createRunner });
    void pool.submit('a', 'a');
    expect(() => pool.submit('a', 'again')).toThrow();
  });
});
