import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PagesItem } from '@/components/pdf-workspace/pages';
import { PdfError } from '@/lib/pdf/errors';
import { compressFiles } from './files';
import { DEFAULT_SETTINGS, type CompressState } from './logic';

const compress = vi.hoisted(() => vi.fn());
vi.mock('@/lib/pdf/engine', async (original) => ({
  ...(await original<object>()),
  getPdfEngine: () => ({ compress }),
}));

const pdf = (name: string, bytes: number, password?: string): PagesItem => ({
  id: name,
  file: new File([new Uint8Array(bytes)], name),
  quiet: false,
  password,
  load: {
    status: 'ready',
    facts: {
      sizes: [{ width: 100, height: 200 }],
      lock: 'none',
      signed: false,
      bookmarks: false,
      attachments: false,
    },
  },
  options: { pages: null },
});
const state = (...items: PagesItem[]): CompressState => ({
  items,
  settings: { ...DEFAULT_SETTINGS, level: 'strong' },
  run: { status: 'idle' },
  undo: null,
  notice: null,
});
const job = () => ({ signal: new AbortController().signal, onProgress: vi.fn() });
const half = { file: new Blob(['x'.repeat(50)]), pictures: 1, shrunk: 1, left: 0 };

beforeEach(() => {
  compress.mockReset();
});

describe('compressFiles', () => {
  it('goes through the files one at a time, and counts by how large they are', async () => {
    let running = 0;
    compress.mockImplementation(async (_source, _level, _shrink, { onProgress }) => {
      expect(++running).toBe(1);
      onProgress(0.5);
      await Promise.resolve();
      running--;
      return half;
    });
    const work = job();
    const made = await compressFiles(state(pdf('a.pdf', 300, 'open'), pdf('b.pdf', 100)), work);
    expect(made.map(({ name }) => name)).toEqual(['a-compressed.pdf', 'b-compressed.pdf']);
    expect(work.onProgress.mock.calls.map(([part]) => part)).toEqual([0.375, 0.75, 0.875, 1]);
    const [source, level, shrink, options] = compress.mock.calls[0]!;
    expect(source).toMatchObject({ file: { name: 'a.pdf' }, password: 'open' });
    expect(level).toEqual({ dpi: 100, quality: 50 });
    expect(shrink).toBeTypeOf('function');
    expect(options.signal).toBe(work.signal);
  });

  it('names the file a problem is about, if there are several', async () => {
    compress.mockResolvedValueOnce(half).mockRejectedValueOnce(new PdfError('out-of-memory'));
    await expect(compressFiles(state(pdf('a.pdf', 9), pdf('b.pdf', 9)), job())).rejects.toThrow(
      /^“b.pdf”: Your browser ran out of memory/,
    );
  });
});

describe('a size limit', () => {
  const under = (...items: PagesItem[]): CompressState => ({
    ...state(...items),
    settings: { mode: 'size', level: 'medium', target: 'custom', customKb: 10 },
  });

  it('tries harder until the file fits, and gives the gentlest one that does', async () => {
    const sizes: Record<number, number> = {
      220: 25_000,
      180: 18_000,
      150: 14_000,
      125: 12_000,
      100: 9_000,
      80: 7_000,
      60: 5_000,
    };
    compress.mockImplementation(async (_source, { dpi }) => ({
      ...half,
      file: new Blob(['x'.repeat(sizes[dpi]!)]),
    }));
    const work = job();
    const [made] = await compressFiles(under(pdf('a.pdf', 30_000)), work);
    expect(compress.mock.calls.map(([, { dpi }]) => dpi)).toEqual([125, 80, 100]);
    expect(made!.blob.size).toBe(9_000);
    expect(compress.mock.calls[0]![3]).toMatchObject({ maxBytes: 10_000, signal: work.signal });
    expect(work.onProgress).toHaveBeenLastCalledWith(1);
  });

  it('leaves a file alone that is small enough', async () => {
    const small = pdf('small.pdf', 10_000, 'open');
    const [made] = await compressFiles(under(small), job());
    expect(compress).not.toHaveBeenCalled();
    expect(made).toMatchObject({ name: 'small.pdf', password: 'open' });
    expect(made!.blob.size).toBe(10_000);
  });

  it('names the file a problem is about here too', async () => {
    compress.mockRejectedValue(new PdfError('out-of-memory'));
    const work = compressFiles(under(pdf('small.pdf', 9), pdf('b.pdf', 30_000)), job());
    await expect(work).rejects.toThrow(/^“b.pdf”: Your browser ran out of memory/);
  });
});
