import { describe, expect, it } from 'vitest';
import { pixelsAt } from './export';

const A4 = { width: 595.276, height: 841.89 };
const LAPTOP = { maxSide: 16_384, maxArea: 268_435_456 };
const OLD_PHONE = { maxSide: 16_384, maxArea: 16_777_216 };

describe('pixelsAt', () => {
  it('gives an A4 page the sizes people know', () => {
    expect(pixelsAt(A4, 72, LAPTOP)).toEqual({ width: 595, height: 842, dpi: 72 });
    expect(pixelsAt(A4, 150, LAPTOP)).toEqual({ width: 1240, height: 1754, dpi: 150 });
    expect(pixelsAt(A4, 300, OLD_PHONE)).toEqual({ width: 2480, height: 3508, dpi: 300 });
    const lying = { width: A4.height, height: A4.width };
    expect(pixelsAt(lying, 150, LAPTOP)).toEqual({ width: 1754, height: 1240, dpi: 150 });
  });

  it('goes as high as the browser can when a page is too large', () => {
    // A1: 7,016 by 9,933 pixels at 300 DPI, or 70 million.
    const a1 = { width: 1683.78, height: 2383.94 };
    expect(pixelsAt(a1, 300, LAPTOP).dpi).toBe(300);
    const small = pixelsAt(a1, 300, OLD_PHONE);
    expect(small.dpi).toBe(147);
    expect(small.width * small.height).toBeLessThanOrEqual(OLD_PHONE.maxArea);
    expect(small.width * small.height).toBeGreaterThan(OLD_PHONE.maxArea * 0.99);
    expect(small.height / small.width).toBeCloseTo(a1.height / a1.width, 2);
    // A roll 20 metres long.
    const roll = pixelsAt({ width: 595, height: 56_693 }, 300, LAPTOP);
    expect(roll).toEqual({ width: 171, height: 16_384, dpi: 20 });
  });

  it('never gives a page nothing', () => {
    const dot = { width: 1, height: 1, dpi: 72 };
    expect(pixelsAt({ width: 1, height: 0.4 }, 72, LAPTOP)).toEqual(dot);
    expect(pixelsAt({ width: 0.4, height: 1 }, 72, LAPTOP)).toEqual(dot);
    expect(pixelsAt({ width: 0.5, height: 80_000 }, 72, LAPTOP)).toMatchObject({
      width: 1,
      height: 16_384,
    });
    expect(pixelsAt({ width: 100, height: 20_000_000 }, 72, LAPTOP).dpi).toBe(1);
  });
});
