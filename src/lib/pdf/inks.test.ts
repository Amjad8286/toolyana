import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixture } from './fixtures';
import { encodeInks, readInks, shrinkInks } from './inks';
import { readJpeg } from './jpeg';
import { shrink } from './samples';

/** A picture in four inks: its colours change slowly, and the lower right quarter is plain black. */
function painting(width: number, height: number) {
  const samples = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const black = x >= width / 2 && y >= height / 2;
      const wave = (length: number) => 128 + 100 * Math.sin((x + 2 * y) / length);
      samples.set(black ? [0, 0, 0, 255] : [wave(40), wave(55), wave(70), 60], (y * width + x) * 4);
    }
  return { samples, width, height };
}

/** Numbers that look random, the same ones every time. */
function noise(length: number): Uint8Array {
  let seed = 1;
  return Uint8Array.from({ length }, () => {
    seed = (seed * 48271) % 2147483647;
    return seed % 256;
  });
}

/** The average difference between two pictures, of 255. */
function difference(a: Uint8Array, b: Uint8Array): number {
  expect(a.length).toBe(b.length);
  return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]!), 0) / a.length;
}

describe('encodeInks', () => {
  it('writes four inks that read back the same', async () => {
    const picture = painting(150, 90);
    const jpg = encodeInks(picture, 85);
    expect(readJpeg(jpg)).toMatchObject({ width: 150, height: 90, components: 4, reversed: true });
    const back = await readInks(jpg);
    expect(back).toMatchObject({ width: 150, height: 90 });
    expect(difference(back!.samples, picture.samples)).toBeLessThan(2);
    // Black stays only black: a trace of the other inks under it would show in print.
    const corner = [...back!.samples.subarray(-4)];
    expect(Math.max(...corner.slice(0, 3))).toBeLessThanOrEqual(2);
    expect(corner[3]).toBeGreaterThan(252);
  });

  it('gets smaller with the quality', () => {
    const picture = painting(400, 400);
    const [high, middle, low] = [90, 70, 50].map((quality) => encodeInks(picture, quality).length);
    expect(high).toBeGreaterThan(middle!);
    expect(middle).toBeGreaterThan(low!);
    expect(low).toBeLessThan(picture.samples.length / 40);
  });

  it.each([
    [25, 32],
    [50, 16],
    [75, 8],
    [100, 1],
  ])('at quality %i keeps averages in steps of %i, as other programs do', (quality, step) => {
    const jpg = Buffer.from(encodeInks(painting(8, 8), quality));
    // A marker, two bytes for the length and one for the table's number come before.
    expect(jpg[jpg.indexOf(Buffer.of(0xff, 0xdb)) + 5]).toBe(step);
  });

  it('writes pictures of any size, down to a single dot', async () => {
    for (const [width, height] of [
      [1, 1],
      [16, 16],
      [17, 15],
      [7, 200],
      [200, 3],
    ] as const) {
      const samples = new Uint8Array(width * height * 4).map((_, i) => [30, 90, 150, 10][i % 4]!);
      const back = await readInks(encodeInks({ samples, width, height }, 90));
      expect(back).toMatchObject({ width, height });
      expect(difference(back!.samples, samples)).toBeLessThan(2);
    }
  });

  it('writes noise, which needs every length of code', async () => {
    const [width, height] = [200, 200];
    const dots = noise(width * height * 2);
    // The same in cyan, magenta and yellow: only brightness and black are kept in full detail.
    const samples = new Uint8Array(width * height * 4).map(
      (_, i) => dots[(i >> 2) * 2 + (i % 4 === 3 ? 1 : 0)]!,
    );
    const back = await readInks(encodeInks({ samples, width, height }, 100));
    expect(difference(back!.samples, samples)).toBeLessThan(1);
  });
});

describe('readInks', () => {
  it('gives the numbers as they are stored, for the PDF to say what they mean', async () => {
    // The same picture twice: Adobe's programs store inks the other way round.
    const plain = await readInks(fixture('cmyk.jpg'));
    const adobe = await readInks(fixture('cmyk-adobe.jpg'));
    expect(plain).toMatchObject({ width: adobe!.width, height: adobe!.height });
    expect(
      difference(
        plain!.samples,
        adobe!.samples.map((value) => 255 - value),
      ),
    ).toBeLessThan(3);
  });

  it('refuses what isn’t a JPG in four inks', async () => {
    expect(await readInks(fixture('photo.jpg'))).toBeNull();
    expect(await readInks(new Uint8Array([0xff, 0xd8, 1, 2, 3]))).toBeNull();
  });
});

describe('without a connection', () => {
  const decoder = 'pdfjs-dist/legacy/image_decoders/pdf.image_decoders.mjs';
  afterEach(() => {
    vi.doUnmock(decoder);
    vi.resetModules();
  });

  it('says that its code didn’t load, rather than that the picture is damaged', async () => {
    vi.resetModules();
    vi.doMock(decoder, () => {
      throw new Error('offline');
    });
    const fresh = await import('./inks');
    await expect(fresh.readInks(fixture('cmyk.jpg'))).rejects.toMatchObject({
      code: 'code-unavailable',
    });
  });
});

describe('shrinkInks', () => {
  const size = { width: 150, height: 90 };
  const target = { width: 50, height: 30 };
  const { samples } = painting(150, 90);

  it('makes a JPG or bare numbers smaller', async () => {
    const small = shrink(samples, 4, size, target);
    const jpg = encodeInks({ samples, ...size }, 95);
    for (const job of [
      { format: 'samples', data: samples } as const,
      { format: 'jpeg', data: jpg } as const,
    ]) {
      const back = await readInks((await shrinkInks({ ...job, size, target }, 95))!);
      expect(back).toMatchObject(target);
      expect(difference(back!.samples, small)).toBeLessThan(3);
    }
  });

  it('only squeezes harder when the size is right already', async () => {
    const jpg = await shrinkInks({ format: 'samples', data: samples, size, target: size }, 60);
    expect(jpg).toEqual(encodeInks({ samples, ...size }, 60));
  });

  it('gives nothing for a JPG that can’t be read', async () => {
    const data = fixture('cmyk.jpg').subarray(0, 40);
    expect(await shrinkInks({ format: 'jpeg', data, size, target }, 60)).toBeNull();
  });
});
