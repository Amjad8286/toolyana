import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PagesItem } from '@/components/pdf-workspace/pages';
import { PdfError } from '@/lib/pdf/errors';
import { compressFiles } from './files';
import type { CompressState } from './logic';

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
  settings: { level: 'strong' },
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
