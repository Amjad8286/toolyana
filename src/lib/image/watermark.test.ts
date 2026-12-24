import { describe, expect, it } from 'vitest';
import type { Watermark, WatermarkPosition } from './types';
import { MAX_TILES, markCentres, markScale, rotatedBox, shadowColour } from './watermark';

const mark = (patch: Partial<Watermark> = {}): Watermark => ({
  content: {
    type: 'text',
    text: '© Toolyana',
    font: 'sans-serif',
    bold: true,
    color: '#ffffff',
    shadow: true,
  },
  position: 'bottom-right',
  tiled: false,
  opacity: 0.6,
  size: 0.05,
  rotation: 0,
  margin: 0.03,
  ...patch,
});

describe('rotatedBox', () => {
  it('swaps the sides for a quarter turn and grows for other angles', () => {
    expect(rotatedBox({ width: 100, height: 50 }, 0)).toEqual({ width: 100, height: 50 });
    const quarter = rotatedBox({ width: 100, height: 50 }, 90);
    expect(quarter.width).toBeCloseTo(50);
    expect(quarter.height).toBeCloseTo(100);
    const diagonal = rotatedBox({ width: 100, height: 100 }, 45);
    expect(diagonal.width).toBeCloseTo(141.42);
    expect(rotatedBox({ width: 100, height: 50 }, -30)).toEqual(
      rotatedBox({ width: 100, height: 50 }, 30),
    );
  });
});

describe('markScale', () => {
  const photo = { width: 4000, height: 3000 };

  it('sizes text by the image’s shorter side', () => {
    // Measured at 100 px: 5 % of 3000 px is a 150 px font.
    expect(markScale(photo, { width: 500, height: 80 }, 100, mark())).toBeCloseTo(1.5);
    // Turned on its side, the same photo gets the same text.
    expect(
      markScale({ width: 3000, height: 4000 }, { width: 500, height: 80 }, 100, mark()),
    ).toBeCloseTo(1.5);
  });

  it('sizes a logo by its longer side', () => {
    const logo = mark({ size: 0.2 });
    expect(markScale(photo, { width: 200, height: 100 }, 200, logo)).toBeCloseTo(3);
  });

  it('shrinks long text to fit inside the margins, never cutting it off', () => {
    const portrait = { width: 1000, height: 3000 };
    const k = markScale(portrait, { width: 3000, height: 80 }, 100, mark({ size: 0.1 }));
    expect(3000 * k).toBeCloseTo(1000 - 2 * 30);
  });

  it('fits a turned mark by the box it takes up', () => {
    const k = markScale(
      { width: 1000, height: 600 },
      { width: 800, height: 100 },
      100,
      mark({ size: 0.5, rotation: 90 }),
    );
    expect(800 * k).toBeCloseTo(600 - 2 * 18);
  });

  it('fits a tiled copy inside the image, without margins', () => {
    const k = markScale(
      { width: 1000, height: 1000 },
      { width: 2000, height: 100 },
      100,
      mark({ size: 1, tiled: true }),
    );
    expect(2000 * k).toBeCloseTo(1000);
  });
});

describe('markCentres', () => {
  const image = { width: 1000, height: 800 };
  const drawn = { width: 200, height: 100 };

  it('places one copy in each of the nine places, inside the margins', () => {
    const at = (position: WatermarkPosition, patch: Partial<Watermark> = {}) =>
      markCentres(image, drawn, mark({ position, margin: 0.05, ...patch }));
    expect(at('top-left')).toEqual([{ x: 140, y: 90 }]);
    expect(at('top')).toEqual([{ x: 500, y: 90 }]);
    expect(at('top-right')).toEqual([{ x: 860, y: 90 }]);
    expect(at('left')).toEqual([{ x: 140, y: 400 }]);
    expect(at('center')).toEqual([{ x: 500, y: 400 }]);
    expect(at('right')).toEqual([{ x: 860, y: 400 }]);
    expect(at('bottom-left')).toEqual([{ x: 140, y: 710 }]);
    expect(at('bottom')).toEqual([{ x: 500, y: 710 }]);
    expect(at('bottom-right')).toEqual([{ x: 860, y: 710 }]);
  });

  it('keeps the margin to the turned copy’s box', () => {
    const [centre] = markCentres(
      image,
      drawn,
      mark({ position: 'bottom-right', margin: 0.05, rotation: 90 }),
    );
    expect(centre!.x).toBeCloseTo(1000 - 40 - 50);
    expect(centre!.y).toBeCloseTo(800 - 40 - 100);
  });

  it('tiles from the centre, in rows offset by half a copy', () => {
    const tiled = mark({ tiled: true, margin: 0.1 });
    const centres = markCentres(image, drawn, tiled);
    // A gap of 10 % of 800 px between copies: 280 px across, 180 px down.
    expect(centres).toContainEqual({ x: 500, y: 400 });
    expect(centres).toContainEqual({ x: 780, y: 400 });
    expect(centres).toContainEqual({ x: 640, y: 580 });
    expect(centres).toContainEqual({ x: 360, y: 220 });
  });

  it('covers every corner, even turned on a wide image', () => {
    const wide = { width: 2000, height: 500 };
    const tiled = mark({ tiled: true, rotation: 30, margin: 0.05 });
    const centres = markCentres(wide, drawn, tiled);
    const reach = Math.hypot(drawn.width + 25, drawn.height + 25);
    for (const [x, y] of [
      [0, 0],
      [2000, 0],
      [0, 500],
      [2000, 500],
    ] as const) {
      const nearest = Math.min(...centres.map((c) => Math.hypot(c.x - x, c.y - y)));
      expect(nearest).toBeLessThan(reach);
    }
  });

  it('keeps only copies that can touch the image', () => {
    const centres = markCentres(image, drawn, mark({ tiled: true, rotation: 20 }));
    const half = Math.hypot(drawn.width, drawn.height) / 2;
    for (const c of centres) {
      expect(c.x).toBeGreaterThanOrEqual(-half);
      expect(c.x).toBeLessThanOrEqual(image.width + half);
      expect(c.y).toBeGreaterThanOrEqual(-half);
      expect(c.y).toBeLessThanOrEqual(image.height + half);
    }
  });

  it('draws at most MAX_TILES copies, spreading them out to cover the image', () => {
    const tiny = { width: 1, height: 1 };
    const centres = markCentres(
      { width: 4000, height: 3000 },
      tiny,
      mark({ tiled: true, margin: 0 }),
    );
    expect(centres.length).toBeLessThanOrEqual(MAX_TILES);
    expect(centres.length).toBeGreaterThan(MAX_TILES / 4);
    const xs = centres.map((c) => c.x);
    expect(Math.min(...xs)).toBeLessThan(100);
    expect(Math.max(...xs)).toBeGreaterThan(3900);
  });
});

describe('shadowColour', () => {
  it('is dark under light text and light under dark text', () => {
    const DARK = 'rgba(0, 0, 0, 0.55)';
    const LIGHT = 'rgba(255, 255, 255, 0.55)';
    expect(shadowColour('#ffffff')).toBe(DARK);
    expect(shadowColour('#ffeb3b')).toBe(DARK);
    expect(shadowColour('#000000')).toBe(LIGHT);
    expect(shadowColour('#1e3a8a')).toBe(LIGHT);
  });
});
