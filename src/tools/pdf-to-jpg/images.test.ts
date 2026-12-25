import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PagesItem } from '@/components/pdf-workspace/pages';
import { PdfError } from '@/lib/pdf/errors';
import { PageFailed, exportPages } from '@/lib/pdf/export';
import { saveImages } from './images';
import { DEFAULT_SETTINGS, type ImagesState } from './logic';

vi.mock('@/lib/pdf/export', async (original) => ({
  ...(await original<object>()),
  exportPages: vi.fn(),
}));

const pdf = (name: string, pages: number): PagesItem => ({
  id: name,
  file: new File([], name),
  quiet: false,
  load: {
    status: 'ready',
    facts: {
      sizes: Array.from({ length: pages }, (_, i) => ({ width: 100 + i, height: 200 })),
      lock: 'none',
      signed: false,
      bookmarks: false,
      attachments: false,
    },
  },
  options: { pages: null },
});
const state = (...items: PagesItem[]): ImagesState => ({
  items,
  settings: DEFAULT_SETTINGS,
  run: { status: 'idle' },
  undo: null,
  notice: null,
});
const picture = {
  blob: new Blob(['large']),
  small: new Blob(['small']),
  width: 208,
  height: 417,
  dpi: 150,
};
const job = () => ({ signal: new AbortController().signal, onProgress: vi.fn() });

beforeEach(() => {
  vi.mocked(exportPages).mockImplementation(async (_, pages, __, { onPage }) => {
    for (const page of pages) onPage({ ...picture, dpi: page === 1 ? 90 : 150 }, page);
  });
});

describe('saveImages', () => {
  it('gives each picture its name, its page’s shape and what to know about it', async () => {
    const work = job();
    const made = await saveImages(state(pdf('a.pdf', 2), pdf('b.pdf', 1)), work);
    expect(made.map(({ name, sizes, note }) => [name, sizes[0]!.width, note])).toEqual([
      ['a-page-1.jpg', 100, undefined],
      [
        'a-page-2.jpg',
        101,
        'This page is too large for 150 DPI in a browser. It was saved at 90 DPI.',
      ],
      ['b.jpg', 100, undefined],
    ]);
    expect(made[0]).toMatchObject({
      blob: picture.blob,
      picture: picture.small,
      detail: '208 × 417 px · 5 B',
    });
    expect(work.onProgress.mock.calls.map(([part]) => part)).toEqual([1 / 3, 2 / 3, 1]);
  });

  it('names the chosen pages after their own numbers', async () => {
    const some = { ...pdf('a.pdf', 4), options: { pages: [1, 3] } };
    const made = await saveImages(state(some), job());
    expect(made.map(({ name, sizes }) => [name, sizes[0]!.width])).toEqual([
      ['a-page-2.jpg', 101],
      ['a-page-4.jpg', 103],
    ]);
  });

  it('says which page of which file couldn’t be drawn', async () => {
    vi.mocked(exportPages).mockRejectedValue(new PageFailed(2));
    await expect(saveImages(state(pdf('a.pdf', 3)), job())).rejects.toThrow(
      'Page 3 of “a.pdf” couldn’t be drawn. It may be damaged. Leave it out, then try again.',
    );
  });

  it('names the file another problem is about, if there are several', async () => {
    vi.mocked(exportPages)
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(new PdfError('file-changed'));
    await expect(saveImages(state(pdf('a.pdf', 1), pdf('b.pdf', 1)), job())).rejects.toThrow(
      /^“b.pdf”: This file was changed or moved/,
    );
  });
});
