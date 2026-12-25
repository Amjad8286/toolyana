import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfError } from './errors';
import type { PdfSource } from './protocol';
import { Thumbnails, type Drawer } from './thumbnails';

const source = (name: string): PdfSource => ({ file: new File([name], `${name}.pdf`) });

/** A stand-in for PDF.js: notes what is opened, drawn and closed, and draws when told to. */
function setUp() {
  const log: string[] = [];
  const waiting: { page: string; done: () => void; fail: (error: unknown) => void }[] = [];
  const open = vi.fn(async ({ file }: PdfSource): Promise<Drawer> => {
    const name = (file as File).name.replace('.pdf', '');
    log.push(`open ${name}`);
    return {
      draw: (page) =>
        new Promise((resolve, reject) => {
          log.push(`draw ${name}${page}`);
          waiting.push({
            page: `${name}${page}`,
            done: () => resolve(new Blob([`${name}${page}`])),
            fail: reject,
          });
        }),
      close: () => log.push(`close ${name}`),
    };
  });
  /** Waits for the next page to be started, then ends it. */
  const next = async (error?: unknown) => {
    await vi.waitFor(() => expect(waiting.length).toBeGreaterThan(0));
    const { page, done, fail } = waiting.shift()!;
    if (error) fail(error);
    else done();
    await vi.advanceTimersByTimeAsync(0);
    return page;
  };
  return { log, open, next, waiting, thumbnails: new Thumbnails(open) };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('Thumbnails', () => {
  it('draws one page at a time, in the order asked, and says when each is there', async () => {
    const { thumbnails, next, waiting } = setUp();
    const a = source('a');
    const seen = vi.fn();
    thumbnails.watch('a', a, 0, seen);
    thumbnails.watch('a', a, 1, seen);
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    expect(thumbnails.peek('a', 0)).toBeUndefined();
    expect(await next()).toBe('a0');
    expect(thumbnails.peek('a', 0)).toMatch(/^blob:/);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(await next()).toBe('a1');
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('skips a page that scrolled away, unless someone else still wants it', async () => {
    const { thumbnails, next, log } = setUp();
    const a = source('a');
    thumbnails.watch('a', a, 0, () => {});
    const leave1 = thumbnails.watch('a', a, 1, () => {});
    const leave2 = thumbnails.watch('a', a, 2, () => {});
    thumbnails.watch('a', a, 2, () => {});
    leave1();
    leave2();
    await next();
    expect(await next()).toBe('a2');
    expect(log).toEqual(['open a', 'draw a0', 'draw a2']);
  });

  it('keeps a page it has drawn', async () => {
    const { thumbnails, next, log } = setUp();
    const a = source('a');
    thumbnails.watch('a', a, 0, () => {})();
    thumbnails.watch('a', a, 0, () => {});
    await next();
    const url = thumbnails.peek('a', 0);
    const again = vi.fn();
    thumbnails.watch('a', a, 0, again);
    await vi.advanceTimersByTimeAsync(0);
    expect(thumbnails.peek('a', 0)).toBe(url);
    expect(again).not.toHaveBeenCalled();
    expect(log.filter((line) => line.startsWith('draw'))).toHaveLength(1);
  });

  it('keeps three files open, and closes the one used longest ago for a fourth', async () => {
    const { thumbnails, next, log } = setUp();
    for (const name of ['a', 'b', 'c']) thumbnails.watch(name, source(name), 0, () => {});
    for (let i = 0; i < 3; i++) await next();
    thumbnails.watch('a', source('a'), 1, () => {});
    await next();
    thumbnails.watch('d', source('d'), 0, () => {});
    await next();
    expect(log.filter((line) => line.startsWith('open'))).toHaveLength(4);
    expect(log.filter((line) => line.startsWith('close'))).toEqual(['close b']);
  });

  it('closes files that nobody has asked about for a while', async () => {
    const { thumbnails, next, log } = setUp();
    thumbnails.watch('a', source('a'), 0, () => {});
    await next();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(log).toContain('close a');
    thumbnails.watch('a', source('a'), 1, () => {});
    expect(await next()).toBe('a1');
  });

  it('keeps a file open while one of its pages is being drawn, however long that takes', async () => {
    const { thumbnails, next, log } = setUp();
    thumbnails.watch('a', source('a'), 0, () => {});
    await next();
    await vi.advanceTimersByTimeAsync(25_000);
    thumbnails.watch('a', source('a'), 1, () => {});
    await vi.advanceTimersByTimeAsync(25_000);
    expect(log).toEqual(['open a', 'draw a0', 'draw a1']);
    await next();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(log).toContain('close a');
  });

  it('lets go of a file that is removed, also while its page is being drawn', async () => {
    const create = vi.spyOn(URL, 'createObjectURL');
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { thumbnails, next, waiting, log } = setUp();
    const seen = vi.fn();
    thumbnails.watch('a', source('a'), 0, () => {});
    await next();
    const url = thumbnails.peek('a', 0);
    thumbnails.watch('a', source('a'), 1, seen);
    thumbnails.watch('a', source('a'), 2, seen);
    thumbnails.watch('b', source('b'), 0, () => {});
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    thumbnails.drop('a');
    expect(revoke).toHaveBeenCalledWith(url);
    expect(await next()).toBe('a1');
    // The picture that came too late isn't left in memory either.
    expect(revoke).toHaveBeenCalledWith(create.mock.results[1]!.value);
    expect(await next()).toBe('b0');
    expect(seen).not.toHaveBeenCalled();
    expect(thumbnails.peek('a', 1)).toBeUndefined();
    expect(log).toContain('close a');
    create.mockRestore();
    revoke.mockRestore();
  });

  it('says null for a page that can’t be drawn, and goes on', async () => {
    const { thumbnails, next, log } = setUp();
    const a = source('a');
    const seen = vi.fn();
    thumbnails.watch('a', a, 0, seen);
    thumbnails.watch('a', a, 1, () => {});
    await next(new Error('odd font'));
    expect(thumbnails.peek('a', 0)).toBeNull();
    expect(seen).toHaveBeenCalledTimes(1);
    await next();
    thumbnails.watch('a', a, 0, () => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(log).toEqual(['open a', 'draw a0', 'draw a1']);
  });

  it('starts afresh when the worker died, without trying the page that killed it again', async () => {
    const { thumbnails, next, log } = setUp();
    const a = source('a');
    thumbnails.watch('b', source('b'), 0, () => {});
    await next();
    thumbnails.watch('a', a, 0, () => {});
    thumbnails.watch('a', a, 1, () => {});
    await next(new PdfError('out-of-memory'));
    expect(thumbnails.peek('a', 0)).toBeNull();
    expect(await next()).toBe('a1');
    expect(log).toEqual([
      'open b',
      'draw b0',
      'open a',
      'draw a0',
      'close b',
      'close a',
      'open a',
      'draw a1',
    ]);
  });

  it('tries again later when PDF.js itself could not be loaded', async () => {
    const { thumbnails, open, next } = setUp();
    open.mockRejectedValueOnce(new PdfError('code-unavailable'));
    const seen = vi.fn();
    const leave = thumbnails.watch('a', source('a'), 0, seen);
    await vi.waitFor(() => expect(seen).toHaveBeenCalled());
    expect(thumbnails.peek('a', 0)).toBeNull();
    leave();
    thumbnails.watch('a', source('a'), 0, () => {});
    await next();
    expect(thumbnails.peek('a', 0)).toMatch(/^blob:/);
  });
});
