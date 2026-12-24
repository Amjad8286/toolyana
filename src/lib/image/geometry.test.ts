import { describe, expect, it } from 'vitest';
import {
  aspectTarget,
  cropRect,
  dimensionsTarget,
  downscaleSteps,
  fitWithin,
  isIdentityPlan,
  isIdentityStep,
  isRightAngle,
  largestCrop,
  outputSize,
  percentTarget,
  planResize,
  previewOperations,
  rotatedSize,
  scaleOperations,
  toPixels,
} from './geometry';
import { NO_ADJUSTMENTS } from './adjust';
import { ASPECT_RATIOS, DEVICE_WIDTHS, SOCIAL_PRESETS } from './presets';
import type {
  AdjustOperation,
  Adjustments,
  CornerFill,
  Operation,
  Rect,
  RotateOperation,
  Size,
  Watermark,
  WatermarkOperation,
} from './types';

const photo = { width: 4000, height: 3000 };

const UNCHANGED: Adjustments = NO_ADJUSTMENTS;
const adjust = (values: Partial<Adjustments> = {}): AdjustOperation => ({
  kind: 'adjust',
  values: { ...UNCHANGED, ...values },
});
const textMark = (patch: Partial<Watermark> = {}, text = '© Toolyana'): WatermarkOperation => ({
  kind: 'watermark',
  mark: {
    content: { type: 'text', text, font: 'sans-serif', bold: true, color: '#ffffff', shadow: true },
    position: 'bottom-right',
    tiled: false,
    opacity: 0.6,
    size: 0.05,
    rotation: 0,
    margin: 0.03,
    ...patch,
  },
});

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

  it('follows crops and rotations', () => {
    const half = { kind: 'crop' as const, x: 0.25, y: 0, width: 0.5, height: 1 };
    expect(outputSize(photo, [half])).toEqual({ width: 2000, height: 3000 });
    expect(outputSize(photo, [half, turn(90)])).toEqual({ width: 3000, height: 2000 });
    expect(outputSize(photo, [turn(180, 'color', true)])).toEqual(photo);
  });
});

const turn = (
  degrees: number,
  corners: CornerFill = 'color',
  flipX = false,
  flipY = false,
): RotateOperation => ({ kind: 'rotate', degrees, flipX, flipY, corners, cornerColor: '#ffffff' });

describe('cropRect', () => {
  it('turns fractions into whole pixels, exactly for values typed in pixels', () => {
    const size = { width: 4032, height: 3024 };
    const crop = { x: 1000 / 4032, y: 517 / 3024, width: 2001 / 4032, height: 1499 / 3024 };
    expect(cropRect(size, crop)).toEqual({ x: 1000, y: 517, width: 2001, height: 1499 });
  });

  it('keeps the crop inside the image and at least one pixel', () => {
    const size = { width: 100, height: 100 };
    expect(cropRect(size, { x: 0.95, y: -0.1, width: 0.2, height: 2 })).toEqual({
      x: 95,
      y: 0,
      width: 5,
      height: 100,
    });
    expect(cropRect(size, { x: 1, y: 0.5, width: 0, height: 0.001 })).toEqual({
      x: 99,
      y: 50,
      width: 1,
      height: 1,
    });
  });
});

describe('largestCrop', () => {
  it('is the whole image without a ratio', () => {
    expect(largestCrop(photo, null)).toEqual({ x: 0, y: 0, width: 4000, height: 3000 });
  });

  it('is the largest centred area of the ratio', () => {
    expect(largestCrop(photo, 1)).toEqual({ x: 500, y: 0, width: 3000, height: 3000 });
    expect(largestCrop(photo, 9 / 16)).toEqual({ x: 1156, y: 0, width: 1688, height: 3000 });
    expect(largestCrop({ width: 1000, height: 1000 }, 16 / 9)).toEqual({
      x: 0,
      y: 219,
      width: 1000,
      height: 563,
    });
  });
});

describe('isRightAngle', () => {
  it('is true for whole quarter turns, either way', () => {
    for (const d of [0, 90, -90, 180, 270, -270, 360, 450]) expect(isRightAngle(d)).toBe(true);
    for (const d of [0.5, 45, -30, 89.5]) expect(isRightAngle(d)).toBe(false);
  });
});

/** Whether `rect`, centred on the turned image's bounding box, lies inside the turned image. */
function insideTurned(size: Size, degrees: number, rect: Size): boolean {
  const a = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].every(([sx, sy]) => {
    // A corner of the result, in the turned image's own (unturned) coordinates.
    const x = (sx! * rect.width) / 2;
    const y = (sy! * rect.height) / 2;
    const u = x * cos + y * sin;
    const v = -x * sin + y * cos;
    return Math.abs(u) <= size.width / 2 && Math.abs(v) <= size.height / 2;
  });
}

describe('rotatedSize', () => {
  it('swaps the sides for quarter turns, exactly', () => {
    for (const d of [90, -90, 270, 450])
      expect(rotatedSize(photo, d, 'crop')).toEqual({ width: 3000, height: 4000 });
    for (const d of [0, 180, -180, 360])
      expect(rotatedSize(photo, d, 'color')).toEqual({ width: 4000, height: 3000 });
  });

  it('holds the whole turned image when the corners are kept', () => {
    expect(rotatedSize({ width: 100, height: 100 }, 45, 'color')).toEqual({
      width: 141,
      height: 141,
    });
    expect(rotatedSize({ width: 400, height: 300 }, -30, 'transparent')).toEqual({
      width: 496,
      height: 460,
    });
  });

  it('is the largest rectangle inside the turned image when the corners are cut off', () => {
    expect(rotatedSize({ width: 100, height: 100 }, 45, 'crop')).toEqual({
      width: 68,
      height: 68,
    });
    for (const [size, degrees] of [
      [photo, 2],
      [photo, -2],
      [{ width: 400, height: 300 }, 30],
      [{ width: 300, height: 1200 }, 12.5],
      [{ width: 1200, height: 300 }, -44.5],
    ] as const) {
      const cut = rotatedSize(size, degrees, 'crop');
      expect(insideTurned(size, degrees, cut), `${degrees}°`).toBe(true);
      // Nearly as large as it can be: 4 px more each way no longer fits.
      expect(insideTurned(size, degrees, { width: cut.width + 4, height: cut.height + 4 })).toBe(
        false,
      );
    }
  });

  it('never goes below one pixel', () => {
    expect(rotatedSize({ width: 2, height: 2 }, 45, 'crop')).toEqual({ width: 1, height: 1 });
  });
});

describe('isIdentityStep', () => {
  it('knows the steps that change nothing', () => {
    const whole: Rect = { x: 0, y: 0, width: 1, height: 1 };
    expect(isIdentityStep(photo, { kind: 'crop', ...whole })).toBe(true);
    expect(isIdentityStep(photo, turn(0))).toBe(true);
    expect(isIdentityStep(photo, turn(360))).toBe(true);
    expect(
      isIdentityStep(photo, {
        kind: 'resize',
        width: 4000,
        height: 3000,
        fit: 'stretch',
        barColor: '#fff',
      }),
    ).toBe(true);
  });

  it('knows the ones that do', () => {
    expect(isIdentityStep(photo, { kind: 'crop', x: 0, y: 0, width: 0.5, height: 1 })).toBe(false);
    expect(isIdentityStep(photo, turn(0, 'color', true))).toBe(false);
    expect(isIdentityStep(photo, turn(0, 'color', false, true))).toBe(false);
    expect(isIdentityStep(photo, turn(90))).toBe(false);
    expect(isIdentityStep(photo, turn(0.5))).toBe(false);
  });
});

describe('scaleOperations', () => {
  it('scales only resize steps: crops are fractions and rotations have no sizes', () => {
    const ops: Operation[] = [
      { kind: 'crop', x: 0.1, y: 0.2, width: 0.5, height: 0.5 },
      { kind: 'resize', width: 1000, height: 800, fit: 'crop', barColor: '#fff' },
      turn(30, 'crop', true),
    ];
    expect(scaleOperations(ops, 0.25)).toEqual([
      ops[0],
      { ...ops[1], width: 250, height: 200 },
      ops[2],
    ]);
  });

  it('keeps every side at least one pixel', () => {
    const op: Operation = { kind: 'resize', width: 3, height: 1, fit: 'stretch', barColor: '#fff' };
    expect(scaleOperations([op], 0.1)).toEqual([{ ...op, width: 1, height: 1 }]);
  });
});

describe('previewOperations', () => {
  const copy = { width: 2400, height: 1800 };

  it('scales resize steps to the preview, as before', () => {
    const resize: Operation = {
      kind: 'resize',
      width: 1080,
      height: 1080,
      fit: 'crop',
      barColor: '#fff',
    };
    expect(previewOperations(photo, copy, [resize], 1200)).toEqual([resize]);
    expect(
      previewOperations(photo, copy, [{ ...resize, width: 3000, height: 3000 }], 1200),
    ).toEqual([{ ...resize, width: 1200, height: 1200 }]);
  });

  it('brings crops and rotations down to the preview size, never drawing more than it shows', () => {
    const half: Operation = { kind: 'crop', x: 0, y: 0, width: 0.5, height: 1 };
    expect(previewOperations(photo, copy, [half], 1200)).toEqual([
      half,
      { kind: 'resize', width: 800, height: 1200, fit: 'stretch', barColor: '#ffffff' },
    ]);
    expect(previewOperations(photo, copy, [turn(45)], 1200).at(-1)).toEqual({
      kind: 'resize',
      width: 1200,
      height: 1200,
      fit: 'stretch',
      barColor: '#ffffff',
    });
  });

  it('adds nothing when the result is already small enough', () => {
    const small = { width: 800, height: 600 };
    expect(previewOperations(small, small, [turn(90)], 1200)).toEqual([turn(90)]);
    expect(previewOperations(small, small, [adjust({ blur: 0.5 })], 1200)).toEqual([
      adjust({ blur: 0.5 }),
    ]);
  });

  it('paints the shown size: paint steps at the end come after the shrink', () => {
    expect(previewOperations(photo, copy, [adjust({ brightness: 0.5 })], 1200)).toEqual([
      { kind: 'resize', width: 1200, height: 900, fit: 'stretch', barColor: '#ffffff' },
      adjust({ brightness: 0.5 }),
    ]);
    expect(previewOperations(photo, copy, [textMark()], 1200)).toEqual([
      { kind: 'resize', width: 1200, height: 900, fit: 'stretch', barColor: '#ffffff' },
      textMark(),
    ]);
  });

  it('keeps a paint step before a geometric one where it is', () => {
    const half: Operation = { kind: 'crop', x: 0, y: 0, width: 0.5, height: 1 };
    expect(previewOperations(photo, copy, [adjust({ sepia: 1 }), half], 1200)).toEqual([
      adjust({ sepia: 1 }),
      half,
      { kind: 'resize', width: 800, height: 1200, fit: 'stretch', barColor: '#ffffff' },
    ]);
  });
});

describe('paint steps', () => {
  const logo: WatermarkOperation = {
    ...textMark(),
    mark: {
      ...textMark().mark,
      content: {
        type: 'logo',
        logo: {
          id: 'logo-1',
          file: new Blob([]),
          info: { format: 'png', orientation: 1, animated: false, hasExif: false, hasGps: false },
          width: 200,
          height: 100,
        },
      },
    },
  };

  it('leave the size as it is', () => {
    expect(outputSize(photo, [adjust({ blur: 1 }), textMark(), logo])).toEqual(photo);
  });

  it('are no step when they would change nothing', () => {
    expect(isIdentityStep(photo, adjust())).toBe(true);
    expect(isIdentityStep(photo, adjust({ sepia: 0.5 }))).toBe(false);
    expect(isIdentityStep(photo, adjust({ brightness: -0.1 }))).toBe(false);
    expect(isIdentityStep(photo, adjust({ vignette: 0.2 }))).toBe(false);
    expect(isIdentityStep(photo, textMark())).toBe(false);
    expect(isIdentityStep(photo, textMark({}, '   '))).toBe(true);
    expect(isIdentityStep(photo, textMark({ opacity: 0 }))).toBe(true);
    expect(isIdentityStep(photo, logo)).toBe(false);
  });

  it('are not scaled for previews: their sizes are fractions of the image', () => {
    const ops = [adjust({ blur: 1 }), textMark(), logo];
    expect(scaleOperations(ops, 0.25)).toEqual(ops);
  });
});
