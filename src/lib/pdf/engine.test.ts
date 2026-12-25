import { deflateSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CancelledError, PdfJobError, getPdfEngine } from './engine';
import { fixture, pdf, stream } from './fixtures';
import type { SentPicture } from './line';

/** These run the page's own copy of the code: there are no workers here, as in some old browsers. */

const LEVEL = { dpi: 100, quality: 60 };

/** Numbers that can't be packed. */
const noise = (length: number) => {
  let seed = 7;
  return Uint8Array.from({ length }, () => (seed = (seed * 48271) % 2147483647) % 256);
};

/** A page with grey pictures of 200 by 200 dots. */
function album(pictures: number) {
  const names = Array.from({ length: pictures }, (_, i) => i);
  const file = pdf(
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources << /XObject << ${names.map((i) => `/P${i} ${i + 5} 0 R`).join(' ')} >> >> >>`,
    stream(names.map((i) => `q 36 0 0 36 0 0 cm /P${i} Do Q`).join('\n')),
    ...names.map((i) =>
      stream(
        Buffer.from(deflateSync(noise(40_000).map((value) => value ^ i))).toString('latin1'),
        '/Type /XObject /Subtype /Image /Width 200 /Height 200 /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /FlateDecode',
      ),
    ),
  );
  return { file: new Blob([file]) };
}

const grey = () => Promise.resolve(new Blob([fixture('grey.jpg')]));
/** Waits until it is told to stop, as work that takes long does. */
const slow = vi.fn(
  (_: SentPicture, signal: AbortSignal) =>
    new Promise<Blob | null>((_, reject) =>
      signal.addEventListener('abort', () => reject(new CancelledError())),
    ),
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('compress', () => {
  it('gets its pictures made smaller on the page, and says how far it is', async () => {
    const source = album(3);
    const steps: number[] = [];
    const shrink = vi.fn(grey);
    const onProgress = (progress: number) => steps.push(progress);
    const done = await getPdfEngine().compress(source, LEVEL, shrink, { onProgress });
    expect(done).toMatchObject({ pictures: 3, shrunk: 3, left: 0 });
    expect(done.file!.size).toBeLessThan(source.file.size / 10);
    expect(shrink).toHaveBeenCalledTimes(3);
    expect(steps).toHaveLength(3);
    expect(steps.at(-1)).toBe(1);
  });

  it('stops the pictures as well when it is cancelled', async () => {
    slow.mockClear();
    const controller = new AbortController();
    const work = getPdfEngine().compress(album(3), LEVEL, slow, { signal: controller.signal });
    await vi.waitFor(() => expect(slow).toHaveBeenCalled());
    controller.abort();
    await expect(work).rejects.toBeInstanceOf(CancelledError);
    expect(slow.mock.calls.every(([, own]) => own.aborted)).toBe(true);
  });

  it('doesn’t start when it was cancelled before', async () => {
    const shrink = vi.fn(grey);
    const signal = AbortSignal.abort();
    const work = getPdfEngine().compress(album(1), LEVEL, shrink, { signal });
    await expect(work).rejects.toBeInstanceOf(CancelledError);
    expect(shrink).not.toHaveBeenCalled();
  });

  it('doesn’t unpack on a phone what only a computer has the memory for', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)',
      maxTouchPoints: 5,
    });
    const [width, height] = [4100, 4000];
    const file = pdf(
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources << /XObject << /A 5 0 R >> >> >>',
      stream('q 200 0 0 200 0 0 cm /A Do Q'),
      stream(
        deflateSync(new Uint8Array(width * height)).toString('latin1'),
        `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /FlateDecode`,
      ),
    );
    const shrink = vi.fn(grey);
    const done = await getPdfEngine().compress({ file: new Blob([file]) }, LEVEL, shrink);
    expect(done).toMatchObject({ pictures: 1, shrunk: 0, left: 0 });
    expect(shrink).not.toHaveBeenCalled();
  });

  it('ends with the reason when a picture can’t even be tried, and stops the others', async () => {
    slow.mockClear();
    let calls = 0;
    const work = getPdfEngine().compress(album(3), LEVEL, (picture, signal) =>
      ++calls === 2 ? Promise.reject(new Error('no code')) : slow(picture, signal),
    );
    await expect(work).rejects.toThrow('no code');
    expect(slow.mock.calls[0]![1].aborted).toBe(true);
    // The next job isn't in its way.
    expect((await getPdfEngine().compress(album(1), LEVEL, grey)).shrunk).toBe(1);
  });

  it('says what is wrong with a file', async () => {
    const work = getPdfEngine().compress(
      { file: new Blob([fixture('locked-rc4.pdf')]) },
      LEVEL,
      grey,
    );
    await expect(work).rejects.toMatchObject({ code: 'needs-password' });
    await expect(work).rejects.toBeInstanceOf(PdfJobError);
  });
});
