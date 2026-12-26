import { describe, expect, it, vi } from 'vitest';
import type { Smaller } from '@/lib/pdf/protocol';
import { STEPS, SOFT_FROM, fitUnder, type Step } from './limit';

const blob = (size: number) => ({ size }) as Blob;
/** A file whose size at each step is known; null where hardly anything was saved. */
function runs(sizes: (number | null)[], counts: Partial<Smaller> = {}) {
  const tried: number[] = [];
  const run = vi.fn(async (step: Step, onProgress: (part: number) => void) => {
    const at = STEPS.indexOf(step);
    tried.push(at);
    onProgress(0.5);
    const size = sizes[at]!;
    return {
      file: size === null ? null : blob(size),
      pictures: 3,
      shrunk: 3,
      left: 0,
      ...counts,
    };
  });
  return { run, tried };
}
const SIZES = [700, 600, 500, 400, 300, 200, 100];

describe('STEPS', () => {
  it('goes further with every step', () => {
    for (const [i, { dpi, quality }] of STEPS.entries())
      if (i > 0) {
        expect(dpi).toBeLessThan(STEPS[i - 1]!.dpi);
        expect(quality).toBeLessThan(STEPS[i - 1]!.quality);
      }
  });
});

describe('fitUnder', () => {
  it.each(SIZES.map((size, step) => [size, step]))(
    'finds the gentlest step for %i bytes, in three runs at most',
    async (size, step) => {
      const { run, tried } = runs(SIZES);
      const found = await fitUnder(size, run, () => {});
      expect(found).toMatchObject({ step, file: { size } });
      expect(tried.length).toBeLessThanOrEqual(3);
      expect(await fitUnder(size + 50, runs(SIZES).run, () => {})).toMatchObject({ step });
    },
  );

  it('gives the smallest file when none fits', async () => {
    const { run, tried } = runs(SIZES);
    expect(await fitUnder(99, run, () => {})).toMatchObject({ step: 6, file: { size: 100 } });
    expect(tried).toEqual([3, 5, 6]);
    // The strongest step isn't always the smallest, and may not have saved anything.
    const odd = runs([700, 600, 500, 400, 300, 200, null]);
    expect(await fitUnder(99, odd.run, () => {})).toMatchObject({ step: 5, file: { size: 200 } });
    const none = runs(SIZES.map(() => null));
    expect(await fitUnder(99, none.run, () => {})).toMatchObject({ file: null });
  });

  it('runs once when there is no picture to give, as every step is the same then', async () => {
    const over = runs(SIZES, { shrunk: 0, left: 0 });
    expect(await fitUnder(99, over.run, () => {})).toMatchObject({ file: { size: 400 } });
    expect(over.tried).toEqual([3]);
    const under = runs(SIZES, { pictures: 0, shrunk: 0, left: 0 });
    expect(await fitUnder(500, under.run, () => {})).toMatchObject({ file: { size: 400 } });
    expect(under.tried).toEqual([3]);
  });

  it('counts its progress over the three runs', async () => {
    const onProgress = vi.fn();
    await fitUnder(300, runs(SIZES).run, onProgress);
    expect(onProgress.mock.calls.map(([part]) => Math.round(part * 100))).toEqual([17, 50, 83]);
  });
});

it('calls pictures soft past Strong', () => {
  expect(STEPS[SOFT_FROM - 1]).toEqual({ dpi: 100, quality: 50 });
});
