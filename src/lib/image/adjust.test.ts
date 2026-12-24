import { describe, expect, it } from 'vitest';
import {
  NO_ADJUSTMENTS,
  adjustPixels,
  adjustReach,
  applyColour,
  blurSigma,
  boxBlur,
  boxRadii,
  colourMatrix,
  planStrips,
  sharpenRadius,
  toneTable,
} from './adjust';
import type { Adjustments } from './types';

const values = (patch: Partial<Adjustments>): Adjustments => ({ ...NO_ADJUSTMENTS, ...patch });

/** RGBA pixels, `width` × `height`, each from `fill(x, y)`. */
function image(
  width: number,
  height: number,
  fill: (x: number, y: number) => readonly number[],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(fill(x, y), (y * width + x) * 4);
  return data;
}

const pixel = (data: Uint8ClampedArray, width: number, x: number, y: number) =>
  Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4));

/** The same grain every time: a small linear congruential generator. */
function noise(width: number, height: number, alpha = false): Uint8ClampedArray {
  let seed = 7;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) >>> 24;
  return image(width, height, () => [next(), next(), next(), alpha ? next() : 255]);
}

describe('toneTable', () => {
  it('changes nothing at 0', () => {
    const table = toneTable(NO_ADJUSTMENTS);
    for (let v = 0; v < 256; v++) expect(table[v]).toBe(v);
  });

  it('lightens and darkens the middle, keeping black and white', () => {
    const lighter = toneTable(values({ brightness: 0.5 }));
    const darker = toneTable(values({ brightness: -0.5 }));
    expect(lighter[0]).toBe(0);
    expect(lighter[255]).toBe(255);
    expect(lighter[128]).toBeGreaterThan(150);
    expect(darker[0]).toBe(0);
    expect(darker[255]).toBe(255);
    expect(darker[128]).toBeLessThan(105);
  });

  it('spreads or flattens the tones about the middle', () => {
    const punchy = toneTable(values({ contrast: 0.5 }));
    expect(punchy[64]).toBeLessThan(64);
    expect(punchy[192]).toBeGreaterThan(192);
    const flat = toneTable(values({ contrast: -1 }));
    expect(flat[0]).toBeGreaterThan(80);
    expect(flat[255]).toBeLessThan(175);
  });

  it('lifts or deepens the shadows, keeping black, white and the highlights', () => {
    const lifted = toneTable(values({ shadows: 1 }));
    expect(lifted[0]).toBe(0);
    expect(lifted[255]).toBe(255);
    expect(lifted[64]).toBeGreaterThan(110);
    expect(lifted[230]).toBeLessThanOrEqual(232);
    const deeper = toneTable(values({ shadows: -1 }));
    expect(deeper[0]).toBe(0);
    expect(deeper[64]).toBeLessThan(45);
    expect(deeper[230]).toBeGreaterThanOrEqual(229);
  });

  it('recovers or brightens the highlights, keeping black, white and the shadows', () => {
    const recovered = toneTable(values({ highlights: -1 }));
    expect(recovered[255]).toBe(255);
    expect(recovered[191]).toBeLessThan(140);
    expect(recovered[40]).toBeGreaterThanOrEqual(37);
    const brighter = toneTable(values({ highlights: 1 }));
    expect(brighter[0]).toBe(0);
    expect(brighter[191]).toBeGreaterThan(210);
  });

  it('fades black to a soft grey, keeping white', () => {
    const faded = toneTable(values({ fade: 1 }));
    expect(faded[0]).toBeGreaterThan(50);
    expect(faded[0]).toBeLessThan(70);
    expect(faded[255]).toBe(255);
  });

  it('never makes a tone darker than a darker one', () => {
    for (const patch of [
      { shadows: 1 },
      { shadows: -1 },
      { highlights: 1 },
      { highlights: -1 },
      { brightness: -1, contrast: 1, shadows: 1, highlights: -1 },
      { brightness: 1, contrast: -1, shadows: -1, highlights: 1, fade: 1 },
    ]) {
      const table = toneTable(values(patch));
      for (let v = 1; v < 256; v++) expect(table[v]).toBeGreaterThanOrEqual(table[v - 1]!);
    }
  });
});

describe('colourMatrix and applyColour', () => {
  it('is the identity when nothing changes', () => {
    expect(colourMatrix(NO_ADJUSTMENTS)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const data = noise(8, 8);
    const before = data.slice();
    applyColour(data, NO_ADJUSTMENTS);
    expect(data).toEqual(before);
  });

  it('turns colours grey, keeping their lightness', () => {
    const data = image(1, 1, () => [255, 0, 0, 255]);
    applyColour(data, values({ greyscale: 1 }));
    const [r, g, b, a] = pixel(data, 1, 0, 0);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(r).toBeCloseTo(54, -1);
    expect(a).toBe(255);
    const grey = image(1, 1, () => [255, 0, 0, 255]);
    applyColour(grey, values({ saturation: -1 }));
    expect(new Set(pixel(grey, 1, 0, 0).slice(0, 3)).size).toBe(1);
  });

  it('gives grey a brown tint in sepia', () => {
    const data = image(1, 1, () => [128, 128, 128, 255]);
    applyColour(data, values({ sepia: 1 }));
    const [r, g, b] = pixel(data, 1, 0, 0);
    expect(r).toBeGreaterThan(g!);
    expect(g).toBeGreaterThan(b!);
  });

  it('warms with more red and less blue, and cools the other way', () => {
    const warm = image(1, 1, () => [128, 128, 128, 255]);
    applyColour(warm, values({ warmth: 1 }));
    const [r, g, b] = pixel(warm, 1, 0, 0);
    expect(r).toBeGreaterThan(128);
    expect(g).toBe(128);
    expect(b).toBeLessThan(128);
    const cool = image(1, 1, () => [128, 128, 128, 255]);
    applyColour(cool, values({ warmth: -1 }));
    expect(pixel(cool, 1, 0, 0)[0]).toBeLessThan(128);
    expect(pixel(cool, 1, 0, 0)[2]).toBeGreaterThan(128);
  });

  it('tints towards magenta, or towards green the other way', () => {
    const magenta = image(1, 1, () => [128, 128, 128, 255]);
    applyColour(magenta, values({ tint: 1 }));
    const [r, g, b] = pixel(magenta, 1, 0, 0);
    expect(g).toBeLessThan(128);
    expect(r).toBeGreaterThan(g!);
    expect(b).toBeGreaterThan(g!);
    const green = image(1, 1, () => [128, 128, 128, 255]);
    applyColour(green, values({ tint: -1 }));
    const [r2, g2, b2] = pixel(green, 1, 0, 0);
    expect(g2).toBeGreaterThan(128);
    expect(r2).toBeLessThan(g2!);
    expect(b2).toBeLessThan(g2!);
  });

  it('makes dull colours much more vivid with vibrance, and vivid ones only a little', () => {
    const spread = (rgb: readonly number[]) => Math.max(...rgb) - Math.min(...rgb);
    const run = (rgb: number[], vibrance: number) => {
      const data = image(1, 1, () => [...rgb, 255]);
      applyColour(data, values({ vibrance }));
      return pixel(data, 1, 0, 0).slice(0, 3);
    };
    expect(spread(run([140, 120, 120], 1)) / 20).toBeGreaterThan(1.7);
    expect(spread(run([230, 40, 40], 1)) / 190).toBeLessThan(1.3);
    // Less of it mutes the dull colours first.
    expect(spread(run([140, 120, 120], -1))).toBeLessThan(5);
    expect(spread(run([230, 40, 40], -1))).toBeGreaterThan(120);
    expect(run([128, 128, 128], 1)).toEqual([128, 128, 128]);
  });

  it('makes colours more vivid with saturation', () => {
    const data = image(1, 1, () => [200, 100, 100, 255]);
    applyColour(data, values({ saturation: 1 }));
    const [r, g] = pixel(data, 1, 0, 0);
    expect(r! - g!).toBeGreaterThan(100);
  });

  it('never touches alpha', () => {
    const data = image(2, 1, (x) => [90, 120, 200, x === 0 ? 0 : 77]);
    applyColour(data, values({ brightness: 1, contrast: 1, sepia: 1 }));
    expect(pixel(data, 2, 0, 0)[3]).toBe(0);
    expect(pixel(data, 2, 1, 0)[3]).toBe(77);
  });
});

describe('boxRadii', () => {
  it('is no blur at all for a tiny sigma', () => {
    expect(boxRadii(0)).toEqual([0, 0, 0]);
    expect(boxRadii(0.4)).toEqual([0, 0, 0]);
  });

  // Below about 2 px, boxes of odd whole widths can only come near it.
  it('adds up to the variance of the Gaussian it stands for', () => {
    for (const sigma of [2.5, 10, 60]) {
      const variance = boxRadii(sigma).reduce((sum, r) => sum + ((2 * r + 1) ** 2 - 1) / 12, 0);
      expect(Math.abs(variance - sigma ** 2) / sigma ** 2).toBeLessThan(0.15);
    }
  });
});

describe('boxBlur', () => {
  it('leaves an even colour as it is, edges included', () => {
    const data = image(9, 7, () => [10, 200, 30, 255]);
    boxBlur(data, 9, 7, 3);
    for (let i = 0; i < data.length; i += 4)
      expect(Array.from(data.subarray(i, i + 4))).toEqual([10, 200, 30, 255]);
  });

  it('spreads a point over a square, keeping its total', () => {
    const data = image(21, 21, (x, y) =>
      x === 10 && y === 10 ? [250, 250, 250, 255] : [0, 0, 0, 255],
    );
    boxBlur(data, 21, 21, 2);
    expect(pixel(data, 21, 10, 10)[0]).toBe(10);
    expect(pixel(data, 21, 8, 12)[0]).toBe(10);
    expect(pixel(data, 21, 7, 10)[0]).toBe(0);
    let total = 0;
    for (let i = 0; i < data.length; i += 4) total += data[i]!;
    expect(total).toBe(250);
  });

  it('does nothing with a radius of 0', () => {
    const data = noise(6, 6);
    const before = data.slice();
    boxBlur(data, 6, 6, 0);
    expect(data).toEqual(before);
  });
});

describe('radii follow the image size', () => {
  it('blurs harder on a bigger image, and more than in proportion to the amount', () => {
    expect(blurSigma(0, { width: 4000, height: 3000 })).toBe(0);
    expect(blurSigma(1, { width: 4000, height: 3000 })).toBeCloseTo(60);
    expect(blurSigma(1, { width: 400, height: 300 })).toBeCloseTo(6);
    expect(blurSigma(0.5, { width: 4000, height: 3000 })).toBeCloseTo(15);
  });

  it('sharpens at least one pixel wide', () => {
    expect(sharpenRadius({ width: 800, height: 600 })).toBe(1);
    expect(sharpenRadius({ width: 4000, height: 3000 })).toBe(2);
  });

  it('reaches as far as the blur and the sharpen together, and no further', () => {
    const size = { width: 4000, height: 3000 };
    expect(adjustReach(values({ brightness: 1, sepia: 1 }), size)).toBe(0);
    const blur = boxRadii(blurSigma(0.5, size)).reduce((a, b) => a + b, 0);
    expect(adjustReach(values({ blur: 0.5 }), size)).toBe(blur);
    expect(adjustReach(values({ blur: 0.5, sharpen: 1 }), size)).toBe(blur + 2 * 2);
  });
});

describe('adjustPixels', () => {
  it('keeps the colour of edges next to clear pixels when blurring', () => {
    const data = image(9, 9, (x) => (x < 4 ? [255, 0, 0, 255] : [0, 0, 0, 0]));
    adjustPixels(data, 9, 9, values({ blur: 1 }), { width: 300, height: 300 });
    for (let x = 0; x < 9; x++) {
      const [r, g, b, a] = pixel(data, 9, x, 4);
      if (a! > 0) expect([r, g, b]).toEqual([255, 0, 0]);
    }
    expect(pixel(data, 9, 3, 4)[3]).toBeLessThan(255);
    expect(pixel(data, 9, 5, 4)[3]).toBeGreaterThan(0);
  });

  it('sharpens an edge, overshooting on both sides', () => {
    const data = image(16, 4, (x) => (x < 8 ? [100, 100, 100, 255] : [150, 150, 150, 255]));
    adjustPixels(data, 16, 4, values({ sharpen: 1 }), { width: 16, height: 4 });
    expect(pixel(data, 16, 7, 1)[0]).toBeLessThan(100);
    expect(pixel(data, 16, 8, 1)[0]).toBeGreaterThan(150);
    expect(pixel(data, 16, 0, 1)[0]).toBe(100);
    expect(pixel(data, 16, 15, 1)[0]).toBe(150);
  });

  it('darkens the corners with a vignette, leaving the middle and alpha', () => {
    const width = 101;
    const height = 61;
    const data = image(width, height, (x) => [200, 200, 200, x === 0 ? 128 : 255]);
    adjustPixels(data, width, height, values({ vignette: 1 }), { width, height });
    expect(pixel(data, width, 50, 30)).toEqual([200, 200, 200, 255]);
    const corner = pixel(data, width, 0, 0);
    const side = pixel(data, width, 0, 30);
    expect(corner[0]).toBeLessThan(80);
    expect(side[0]).toBeLessThan(200);
    expect(side[0]).toBeGreaterThan(corner[0]!);
    expect(corner[3]).toBe(128);
    // The same distance from the middle across as down: the vignette follows the image's shape.
    expect(pixel(data, width, 100, 30)[0]).toBe(side[0]);
  });

  it('gives the same pixels in strips as all at once', () => {
    // Big enough for a blur of several pixels, so strips need the rows around them.
    const width = 200;
    const height = 150;
    const size = { width, height };
    for (const alpha of [false, true]) {
      const settings = values({
        blur: 1,
        sharpen: 0.6,
        contrast: 0.3,
        warmth: -0.4,
        shadows: 0.5,
        highlights: -0.5,
        fade: 0.3,
        vibrance: 0.4,
        tint: 0.2,
        vignette: 0.8,
      });
      const whole = noise(width, height, alpha);
      const source = whole.slice();
      adjustPixels(whole, width, height, settings, size);

      const striped = new Uint8ClampedArray(source.length);
      const reach = adjustReach(settings, size);
      expect(reach).toBeGreaterThan(5);
      const strips = planStrips(width, height, reach, 4000);
      expect(strips.length).toBeGreaterThan(2);
      for (const s of strips) {
        const part = source.slice(s.top * width * 4, s.bottom * width * 4);
        adjustPixels(part, width, s.bottom - s.top, settings, size, s.top);
        striped.set(
          part.subarray((s.from - s.top) * width * 4, (s.to - s.top) * width * 4),
          s.from * width * 4,
        );
      }
      expect(striped).toEqual(whole);
    }
  });
});

describe('planStrips', () => {
  it('keeps every row exactly once and reads the rows around it', () => {
    const strips = planStrips(100, 1000, 30, 10_000);
    expect(strips[0]!.from).toBe(0);
    expect(strips.at(-1)!.to).toBe(1000);
    for (const [i, s] of strips.entries()) {
      if (i > 0) expect(s.from).toBe(strips[i - 1]!.to);
      expect(s.top).toBe(Math.max(0, s.from - 30));
      expect(s.bottom).toBe(Math.min(1000, s.to + 30));
    }
  });

  it('keeps at least twice the reach per strip, so the rows read around it never dominate', () => {
    const strips = planStrips(4000, 3000, 200, 2_000_000);
    for (const s of strips.slice(0, -1)) expect(s.to - s.from).toBeGreaterThanOrEqual(400);
  });

  it('reads the whole image at once when it is small', () => {
    expect(planStrips(300, 200, 5)).toEqual([{ top: 0, bottom: 200, from: 0, to: 200 }]);
  });
});
