import { describe, expect, it } from 'vitest';
import { cropRect } from '@/lib/image/geometry';
import type { Rect } from '@/lib/image/types';
import {
  DEFAULT_CROP_SETTINGS,
  actionLabel,
  buildCropJob,
  busyLabel,
  moveCrop,
  nudgeCrop,
  reshapeCrop,
  resizeCrop,
  resolveCrop,
  scaleCrop,
  setCropField,
  toBox,
  type CropSettings,
} from './logic';

const photo = { width: 4000, height: 3000 };
const settings = (over: Partial<CropSettings> = {}): CropSettings => ({
  ...DEFAULT_CROP_SETTINGS,
  ...over,
});
const ratioOf = (r: Rect) => r.width / r.height;
const inside = (r: Rect, size = photo) =>
  r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width && r.y + r.height <= size.height;

describe('resolveCrop', () => {
  it('keeps the whole image by default in Free', () => {
    expect(resolveCrop(photo, settings())).toEqual({ x: 0, y: 0, width: 4000, height: 3000 });
  });

  it('takes the largest centred area of a ratio by default', () => {
    expect(resolveCrop(photo, settings({ ratio: '1:1' }))).toEqual({
      x: 500,
      y: 0,
      width: 3000,
      height: 3000,
    });
  });

  it('gives back exactly the pixels a crop was made with', () => {
    const rect = { x: 1000, y: 517, width: 2001, height: 1499 };
    expect(resolveCrop(photo, settings({ crop: toBox(rect, photo) }))).toEqual(rect);
  });

  it('fits a stored crop to the ratio inside itself, centred', () => {
    const crop = toBox({ x: 0, y: 0, width: 2000, height: 1000 }, photo);
    expect(resolveCrop(photo, settings({ ratio: '1:1', crop }))).toEqual({
      x: 500,
      y: 0,
      width: 1000,
      height: 1000,
    });
  });

  it('keeps the ratio and stays inside when a crop is shared with an image of another shape', () => {
    const square = toBox({ x: 500, y: 0, width: 3000, height: 3000 }, photo);
    const portrait = { width: 3000, height: 4000 };
    const rect = resolveCrop(portrait, settings({ ratio: '1:1', crop: square }));
    expect(rect).toEqual({ x: 375, y: 875, width: 2250, height: 2250 });
    expect(inside(rect, portrait)).toBe(true);
  });
});

describe('buildCropJob', () => {
  it('crops in fractions that come back as the same pixels, saved at quality 90', () => {
    const rect = { x: 10, y: 20, width: 1234, height: 567 };
    const job = buildCropJob(photo, settings({ crop: toBox(rect, photo) }));
    expect(job.suffix).toBe('-cropped');
    expect(job.output).toEqual({ format: 'original', quality: 0.9, background: '#ffffff' });
    const [op] = job.operations;
    expect(op?.kind).toBe('crop');
    expect(cropRect(photo, op!)).toEqual(rect);
  });
});

describe('moveCrop', () => {
  it('moves by whole pixels and stops at the edges', () => {
    const rect = { x: 100, y: 100, width: 1000, height: 1000 };
    expect(moveCrop(photo, rect, 50.4, -20.6)).toEqual({ ...rect, x: 150, y: 79 });
    expect(moveCrop(photo, rect, -500, 9000)).toEqual({ ...rect, x: 0, y: 2000 });
  });
});

describe('resizeCrop', () => {
  const rect = { x: 1000, y: 1000, width: 1000, height: 500 };

  it('moves only the dragged sides in Free', () => {
    expect(resizeCrop(photo, rect, 'se', 200, 100, null)).toEqual({
      x: 1000,
      y: 1000,
      width: 1200,
      height: 600,
    });
    expect(resizeCrop(photo, rect, 'w', -300, 999, null)).toEqual({
      x: 700,
      y: 1000,
      width: 1300,
      height: 500,
    });
  });

  it('stops at the image edges and never goes below the smallest size', () => {
    expect(resizeCrop(photo, rect, 'ne', 9000, -9000, null)).toEqual({
      x: 1000,
      y: 0,
      width: 3000,
      height: 1500,
    });
    // Dragged past the opposite corner: it stops at the smallest size, never turns inside out.
    expect(resizeCrop(photo, rect, 'nw', 5000, 5000, null, 10)).toEqual({
      x: 1990,
      y: 1490,
      width: 10,
      height: 10,
    });
  });

  it('keeps a ratio from the opposite corner, whichever way the corner is dragged', () => {
    const wide = { x: 1000, y: 1000, width: 1600, height: 900 };
    const r = 16 / 9;
    const grown = resizeCrop(photo, wide, 'se', 320, 180, r);
    expect(grown).toEqual({ x: 1000, y: 1000, width: 1920, height: 1080 });
    // Straight left still shrinks it.
    const shrunk = resizeCrop(photo, wide, 'se', -400, 0, r);
    expect(shrunk.x).toBe(1000);
    expect(shrunk.width).toBeLessThan(1600);
    expect(ratioOf(shrunk)).toBeCloseTo(r, 2);
    // Up against the image's edge, it stops there and keeps the ratio.
    const big = resizeCrop(photo, wide, 'nw', -5000, -5000, r);
    expect(big.x + big.width).toBe(2600);
    expect(big.y + big.height).toBe(1900);
    expect(inside(big)).toBe(true);
    expect(ratioOf(big)).toBeCloseTo(r, 2);
  });
});

describe('nudgeCrop', () => {
  const rect = { x: 1000, y: 1000, width: 1000, height: 1000 };

  it('moves 1 % of the image per arrow key, 10 % with Shift', () => {
    expect(nudgeCrop(photo, rect, 'ArrowRight', false)).toEqual({ ...rect, x: 1040 });
    expect(nudgeCrop(photo, rect, 'ArrowUp', false)).toEqual({ ...rect, y: 970 });
    expect(nudgeCrop(photo, rect, 'ArrowLeft', true)).toEqual({ ...rect, x: 600 });
    expect(nudgeCrop(photo, rect, 'ArrowDown', true)).toEqual({ ...rect, y: 1300 });
  });

  it('stops at the edges', () => {
    expect(nudgeCrop(photo, { ...rect, x: 10 }, 'ArrowLeft', true)).toEqual({ ...rect, x: 0 });
  });
});

describe('scaleCrop', () => {
  it('grows and shrinks 5 % around the centre, keeping its shape', () => {
    const rect = { x: 1000, y: 1000, width: 1600, height: 900 };
    const up = scaleCrop(photo, rect, 1);
    expect(up).toEqual({ x: 960, y: 978, width: 1680, height: 945 });
    const down = scaleCrop(photo, rect, -1);
    expect(down).toEqual({ x: 1040, y: 1023, width: 1520, height: 855 });
  });

  it('stays inside the image and never vanishes', () => {
    const full = scaleCrop(photo, { x: 50, y: 40, width: 3900, height: 2925 }, 1);
    expect(full).toEqual({ x: 0, y: 0, width: 4000, height: 3000 });
    const tiny = scaleCrop(photo, { x: 0, y: 0, width: 2, height: 1 }, -1);
    expect(tiny.width).toBeGreaterThanOrEqual(1);
    expect(tiny.height).toBeGreaterThanOrEqual(1);
  });
});

describe('setCropField', () => {
  const rect = { x: 3000, y: 100, width: 800, height: 450 };

  it('sets one side, moving the crop back inside before shrinking it', () => {
    expect(setCropField(photo, rect, 'width', 2000, null)).toEqual({
      ...rect,
      x: 2000,
      width: 2000,
    });
    expect(setCropField(photo, rect, 'x', 3900, null)).toEqual({ ...rect, x: 3200 });
    expect(setCropField(photo, rect, 'height', 9999, null)).toEqual({
      ...rect,
      y: 0,
      height: 3000,
    });
  });

  it('sets the other side from the ratio', () => {
    expect(setCropField(photo, rect, 'width', 1600, 16 / 9)).toEqual({
      x: 2400,
      y: 100,
      width: 1600,
      height: 900,
    });
    // Too tall for the image: the height stops at the image and the width follows.
    expect(setCropField(photo, rect, 'width', 4000, 1)).toEqual({
      x: 1000,
      y: 0,
      width: 3000,
      height: 3000,
    });
  });
});

describe('reshapeCrop', () => {
  it('keeps the centre and the area for a new ratio, so going back gives the same box', () => {
    const square = { x: 1000, y: 1000, width: 1200, height: 1200 };
    const wide = reshapeCrop(photo, square, 16 / 9);
    expect(ratioOf(wide)).toBeCloseTo(16 / 9, 2);
    expect(wide.x + wide.width / 2).toBeCloseTo(1600, 0);
    expect(wide.y + wide.height / 2).toBeCloseTo(1600, 0);
    const back = reshapeCrop(photo, wide, 1);
    expect(Math.abs(back.width - 1200)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.x - 1000)).toBeLessThanOrEqual(1);
  });

  it('moves, then shrinks, to stay inside the image', () => {
    const wide = reshapeCrop(photo, { x: 0, y: 0, width: 3000, height: 3000 }, 16 / 9);
    expect(inside(wide)).toBe(true);
    expect(wide.width).toBe(4000);
    expect(ratioOf(wide)).toBeCloseTo(16 / 9, 2);
  });

  it('leaves the crop alone in Free', () => {
    const rect = { x: 1, y: 2, width: 3, height: 4 };
    expect(reshapeCrop(photo, rect, null)).toEqual(rect);
  });
});

describe('labels', () => {
  it('says crop', () => {
    expect(actionLabel(3)).toBe('Crop 3 images');
    expect(busyLabel(1)).toBe('Cropping 1 image…');
  });
});
