import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CANVAS_GLOBALS, pixelsOf, zxing } from '@/lib/codes/fixtures';
import { usualSize } from './kinds';
import { makeFiles } from './save';

beforeEach(() => {
  for (const [name, value] of Object.entries(CANVAS_GLOBALS)) vi.stubGlobal(name, value);
});

const never = new AbortController().signal;
const size = { ...usualSize('code128'), text: true };

describe('makeFiles', () => {
  it('draws each code into a file of its own, named after it', async () => {
    const codes = ['9506000134352', '9506000134369', '9780306406157'];
    const ean = { ...usualSize('ean13'), text: true };
    for (const format of ['png', 'svg'] as const) {
      const files = await makeFiles('ean13', codes, ean, format, () => {}, never);
      expect(files.map((f) => f.name)).toEqual(codes.map((code) => `${code}.${format}`));
      for (const [i, { blob }] of files.entries()) {
        const file = format === 'png' ? Buffer.from(await blob.arrayBuffer()) : await blob.text();
        expect(await zxing(await pixelsOf(file, 1200)), format).toEqual([`EAN13: ${codes[i]}`]);
      }
    }
  });

  it('gives every file a name that is free on Windows and macOS too', async () => {
    const files = await makeFiles(
      'code128',
      ['Box', 'box', 'a/b', 'a:b'],
      size,
      'svg',
      () => {},
      never,
    );
    expect(files.map((f) => f.name)).toEqual(['Box.svg', 'box-2.svg', 'a-b.svg', 'a-b-2.svg']);
  });

  it('reports how far it is, up to the last one', async () => {
    const codes = Array.from({ length: 300 }, (_, i) => `BOX-${i}`);
    const progress: number[] = [];
    await makeFiles('code128', codes, size, 'svg', (done) => progress.push(done), never);
    expect(progress.at(-1)).toBe(300);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    // Not at every code: the page would spend its time on the number.
    expect(progress.length).toBeLessThan(100);
  });

  it('stops when it is told to', async () => {
    const codes = Array.from({ length: 1000 }, (_, i) => `BOX-${i}`);
    const stop = new AbortController();
    const progress: number[] = [];
    const run = makeFiles(
      'code128',
      codes,
      size,
      'svg',
      (done) => {
        progress.push(done);
        stop.abort();
      },
      stop.signal,
    );
    await expect(run).rejects.toThrow();
    expect(progress).toHaveLength(1);
    expect(progress[0]).toBeLessThan(1000);
  });
});
