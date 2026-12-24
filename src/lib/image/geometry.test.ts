import { describe, expect, it } from 'vitest';
import {
  aspectTarget,
  dimensionsTarget,
  downscaleSteps,
  fitWithin,
  isIdentityPlan,
  outputSize,
  percentTarget,
  planResize,
  toPixels,
} from './geometry';
import { ASPECT_RATIOS, DEVICE_WIDTHS, SOCIAL_PRESETS } from './presets';

const photo = { width: 4000, height: 3000 };

describe('toPixels', () => {
  it('converts physical units with the DPI', () => {
    expect(toPixels(10, 'cm', 300)).toBe(1181);
    expect(toPixels(50, 'mm', 300)).toBe(591);
    expect(toPixels(2, 'in', 96)).toBe(192);
    expect(toPixels(640, 'px', 300)).toBe(640);
  });

  it('never returns less than one pixel', () => {
    expect(toPixels(0.01, 'mm', 72)).toBe(1);
  });
});

describe('dimensionsTarget', () => {
  it('works out an empty side from the original ratio', () => {
    expect(dimensionsTarget(photo, { width: 800 })).toEqual({ width: 800, height: 600 });
    expect(dimensionsTarget(photo, { height: 300 })).toEqual({ width: 400, height: 300 });
  });

  it('uses both sides when both are set, and the original size when neither is', () => {
    expect(dimensionsTarget(photo, { width: 1080, height: 1080 })).toEqual({
      width: 1080,
      height: 1080,
    });
    expect(dimensionsTarget(photo, {})).toEqual(photo);
  });
});

describe('percentTarget', () => {
  it('scales both sides and keeps at least one pixel', () => {
    expect(percentTarget(photo, 25)).toEqual({ width: 1000, height: 750 });
    expect(percentTarget(photo, 400)).toEqual({ width: 16000, height: 12000 });
    expect(percentTarget({ width: 3, height: 1 }, 10)).toEqual({ width: 1, height: 1 });
  });
});

describe('aspectTarget', () => {
  it('crops to the largest area of the ratio inside the image', () => {
    expect(aspectTarget(photo, 1, 'crop')).toEqual({ width: 3000, height: 3000 });
    expect(aspectTarget({ width: 3000, height: 4000 }, 16 / 9, 'crop')).toEqual({
      width: 3000,
      height: 1688,
    });
  });

  it('adds bars on the smallest canvas that contains the image', () => {
    expect(aspectTarget(photo, 1, 'color-bars')).toEqual({ width: 4000, height: 4000 });
    expect(aspectTarget(photo, 16 / 9, 'blur-bars')).toEqual({ width: 5333, height: 3000 });
    expect(aspectTarget(photo, 9 / 16, 'transparent-bars')).toEqual({ width: 4000, height: 7111 });
  });

  it('stretches by keeping the width and changing the height', () => {
    expect(aspectTarget(photo, 1, 'stretch')).toEqual({ width: 4000, height: 4000 });
    expect(aspectTarget(photo, 16 / 9, 'stretch')).toEqual({ width: 4000, height: 2250 });
  });
});

describe('planResize', () => {
  it('crops the centre of the source to fill the box', () => {
    expect(planResize(photo, { width: 1000, height: 1000, fit: 'crop' })).toEqual({
      canvas: { width: 1000, height: 1000 },
      source: { x: 500, y: 0, width: 3000, height: 3000 },
      dest: { x: 0, y: 0, width: 1000, height: 1000 },
      background: 'none',
    });
  });

  it('centres the whole image between bars', () => {
    expect(planResize(photo, { width: 1000, height: 1000, fit: 'color-bars' })).toEqual({
      canvas: { width: 1000, height: 1000 },
      source: { x: 0, y: 0, width: 4000, height: 3000 },
      dest: { x: 0, y: 125, width: 1000, height: 750 },
      background: 'color',
    });
    expect(planResize(photo, { width: 1000, height: 1000, fit: 'blur-bars' }).background).toBe(
      'blur',
    );
    expect(
      planResize(photo, { width: 1000, height: 1000, fit: 'transparent-bars' }).background,
    ).toBe('transparent');
  });

  it('stretches the whole image over the whole box', () => {
    expect(planResize(photo, { width: 500, height: 900, fit: 'stretch' })).toEqual({
      canvas: { width: 500, height: 900 },
      source: { x: 0, y: 0, width: 4000, height: 3000 },
      dest: { x: 0, y: 0, width: 500, height: 900 },
      background: 'none',
    });
  });
});

describe('downscaleSteps', () => {
  it('halves until one more halving would pass the target', () => {
    expect(downscaleSteps(photo, { width: 700, height: 525 })).toEqual([
      { width: 2000, height: 1500 },
      { width: 1000, height: 750 },
      { width: 700, height: 525 },
    ]);
  });

  it('draws in one step when the reduction is less than half', () => {
    expect(downscaleSteps(photo, { width: 2500, height: 1875 })).toEqual([
      { width: 2500, height: 1875 },
    ]);
    expect(downscaleSteps(photo, { width: 8000, height: 6000 })).toEqual([
      { width: 8000, height: 6000 },
    ]);
  });

  it('skips halving steps that would be over the area limit', () => {
    expect(
      downscaleSteps({ width: 16000, height: 12000 }, { width: 1000, height: 750 }, 16_777_216),
    ).toEqual([
      { width: 4000, height: 3000 },
      { width: 2000, height: 1500 },
      { width: 1000, height: 750 },
    ]);
  });
});

describe('fitWithin', () => {
  it('shrinks to fit a box and never enlarges', () => {
    expect(fitWithin(photo, { width: 1200, height: 1200 })).toEqual({ width: 1200, height: 900 });
    expect(fitWithin({ width: 300, height: 200 }, { width: 1200, height: 1200 })).toEqual({
      width: 300,
      height: 200,
    });
  });
});

describe('presets', () => {
  it('has the seven aspect ratios', () => {
    expect(ASPECT_RATIOS.map((r) => r.id)).toEqual([
      '1:1',
      '16:9',
      '9:16',
      '4:3',
      '3:4',
      '3:2',
      '2:3',
    ]);
    expect(ASPECT_RATIOS.find((r) => r.id === '16:9')?.ratio).toBeCloseTo(16 / 9);
  });

  it('has the device widths', () => {
    expect(DEVICE_WIDTHS.map((d) => [d.id, d.width])).toEqual([
      ['desktop', 1920],
      ['email', 768],
      ['tablet', 768],
      ['mobile', 320],
    ]);
  });

  it('has the social media sizes', () => {
    expect(SOCIAL_PRESETS.map((p) => [p.id, p.width, p.height])).toEqual([
      ['instagram-post', 1080, 1080],
      ['instagram-story', 1080, 1920],
      ['facebook-post', 1200, 630],
      ['facebook-story', 1080, 1920],
      ['x-post', 1200, 675],
      ['pinterest-pin', 1000, 1500],
      ['linkedin-post', 1200, 627],
    ]);
  });
});

describe('isIdentityPlan', () => {
  it('is true when the image would be drawn whole at its own size', () => {
    expect(
      isIdentityPlan(photo, planResize(photo, { width: 4000, height: 3000, fit: 'crop' })),
    ).toBe(true);
    expect(
      isIdentityPlan(photo, planResize(photo, { width: 4000, height: 3000, fit: 'color-bars' })),
    ).toBe(true);
  });

  it('is false for any change of size or framing', () => {
    expect(
      isIdentityPlan(photo, planResize(photo, { width: 2000, height: 1500, fit: 'stretch' })),
    ).toBe(false);
    expect(
      isIdentityPlan(photo, planResize(photo, { width: 4000, height: 3500, fit: 'crop' })),
    ).toBe(false);
    expect(
      isIdentityPlan(photo, planResize(photo, { width: 4000, height: 3500, fit: 'color-bars' })),
    ).toBe(false);
  });
});

describe('outputSize', () => {
  it('follows each operation in turn', () => {
    const op = (width: number, height: number) => ({
      kind: 'resize' as const,
      width,
      height,
      fit: 'crop' as const,
      barColor: '#fff',
    });
    expect(outputSize(photo, [])).toEqual(photo);
    expect(outputSize(photo, [op(1080, 1080), op(540, 540)])).toEqual({ width: 540, height: 540 });
  });
});
