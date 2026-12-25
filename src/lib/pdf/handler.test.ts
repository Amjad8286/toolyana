import { describe, expect, it } from 'vitest';
import { count, everything, fixture, links, texts } from './fixtures';
import { handlePdfRequest } from './handler';
import type { PdfRequest } from './protocol';

const PLAN = { page: { width: 64, height: 32 }, image: { x: 0, y: 0, width: 64, height: 32 } };

const file = (name: string) => new Blob([fixture(name)]);

/** Runs a request, and gives the answer with the progress it reported on the way. */
async function ask(request: PdfRequest) {
  const progress: number[] = [];
  const answer = await handlePdfRequest(request, (p) => progress.push(p));
  return { ...answer, progress };
}

async function made(request: PdfRequest) {
  const answer = await ask(request);
  if (answer.type !== 'made') throw new Error(JSON.stringify(answer));
  expect(answer.progress.at(-1)).toBe(1);
  expect(answer.files.every((blob) => blob.type === 'application/pdf')).toBe(true);
  return Promise.all(
    answer.files.map(async (blob) => texts(new Uint8Array(await blob.arrayBuffer()))),
  );
}

describe('handlePdfRequest', () => {
  it('says what a file is, or why it can’t be used', async () => {
    expect(await ask({ type: 'inspect', source: { file: file('three.pdf') } })).toMatchObject({
      type: 'inspected',
      facts: { sizes: [{ width: 612, height: 792 }, {}, {}], lock: 'none' },
    });
    const locked = file('locked-aes256.pdf');
    expect(await ask({ type: 'inspect', source: { file: locked } })).toMatchObject({
      type: 'error',
      code: 'needs-password',
    });
    expect(
      await ask({ type: 'inspect', source: { file: locked, password: 'nope' } }),
    ).toMatchObject({ code: 'wrong-password' });
    expect(
      await ask({ type: 'inspect', source: { file: locked, password: 'open' } }),
    ).toMatchObject({ facts: { lock: 'password' } });
  });

  it('merges parts in order, also when one file goes in the middle of another', async () => {
    const sources = [{ file: file('ten.pdf') }, { file: file('locked-rc4.pdf'), password: 'open' }];
    const parts = [
      { source: 0, pages: [0, 1] },
      { source: 1, pages: [2] },
      { source: 0, pages: [9] },
    ];
    expect(await made({ type: 'merge', sources, parts })).toEqual([
      ['Page 1', 'Page 2', 'Sheet 3', 'Page 10'],
    ]);
  });

  it('takes a file added twice as one, so nothing goes in twice and its links still lead across', async () => {
    const merged = async (name: string, ...pages: number[][]) => {
      const answer = await ask({
        type: 'merge',
        sources: [...pages.map(() => ({ file: file(name) })), { file: file('three.pdf') }],
        parts: [
          ...pages.map((list, source) => ({ source, pages: list })),
          { source: pages.length, pages: [0] },
        ],
      });
      if (answer.type !== 'made') throw new Error(JSON.stringify(answer));
      return new Uint8Array(await answer.files[0]!.arrayBuffer());
    };
    const pictures = everything(await merged('shared-pictures.pdf', [0, 1], [1, 2]));
    expect(count(pictures, /\/DCTDecode/g)).toBe(3);
    const web = 'https://example.com/';
    const halves = await merged('linked.pdf', [0, 1, 2], [3, 4, 5]);
    expect((await links(halves))[0]).toEqual([2, 3, 4, 5, 6, web]);
    expect((await texts(halves)).at(-1)).toBe('Sheet 1');
  });

  it('makes a file for each group of pages', async () => {
    const source = { file: file('ten.pdf') };
    expect(await made({ type: 'split', source, groups: [[0, 1, 2], [4], [9, 0]] })).toEqual([
      ['Page 1', 'Page 2', 'Page 3'],
      ['Page 5'],
      ['Page 10', 'Page 1'],
    ]);
  });

  it('makes a page for each image', async () => {
    const image = { file: file('photo.jpg'), orientation: 6, plan: PLAN };
    expect(await made({ type: 'images', images: [image, image] })).toEqual([['', '']]);
  });

  it('says which file went wrong', async () => {
    const good = { file: file('ten.pdf') };
    const parts = [
      { source: 0, pages: [0] },
      { source: 1, pages: [0] },
    ];
    const cut = { file: file('ten.pdf').slice(0, 900) };
    expect(await ask({ type: 'merge', sources: [good, cut, cut], parts })).toMatchObject({
      code: 'damaged',
      item: 1,
    });
    expect(await ask({ type: 'merge', sources: [good, cut], parts })).toMatchObject({
      type: 'error',
      code: 'damaged',
      item: 1,
    });
    // The file on the disk now has fewer pages than when it was added.
    const shorter = { file: file('three.pdf') };
    expect(
      await ask({
        type: 'merge',
        sources: [shorter, good],
        parts: [{ source: 0, pages: [7] }],
      }),
    ).toMatchObject({ code: 'file-changed', item: 0 });
    // Browsers refuse to read a file that was changed or deleted since.
    const gone = { arrayBuffer: () => Promise.reject(new DOMException('', 'NotReadableError')) };
    expect(await ask({ type: 'inspect', source: { file: gone as unknown as Blob } })).toMatchObject(
      { code: 'file-changed' },
    );
    const text = { file: new Blob(['hello']), orientation: 1, plan: PLAN };
    expect(await ask({ type: 'images', images: [text] })).toMatchObject({
      code: 'image-failed',
      item: 0,
    });
  });
});
