import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  MB,
  canvasLimitFor,
  checkBatch,
  checkCanvasSize,
  concurrencyFor,
  deviceEnvFrom,
} from './limits';

describe('LIMITS', () => {
  it('holds the starting limits in one place', () => {
    expect(LIMITS.maxFileBytes).toBe(50 * MB);
    expect(LIMITS.warnFileCount).toBe(100);
    expect(LIMITS.warnTotalBytes).toBe(500 * MB);
  });
});

describe('checkBatch', () => {
  it('lists files over 50 MB and warns above 100 files or 500 MB', () => {
    const small = { size: 2 * MB };
    expect(checkBatch([small, { size: 51 * MB }, small])).toEqual({
      oversized: [1],
      totalBytes: 55 * MB,
      manyFiles: false,
      manyBytes: false,
    });
    expect(checkBatch(new Array(101).fill(small)).manyFiles).toBe(true);
    expect(checkBatch(new Array(100).fill(small)).manyFiles).toBe(false);
    expect(checkBatch(new Array(11).fill({ size: 49 * MB })).manyBytes).toBe(true);
  });
});

describe('canvasLimitFor', () => {
  it('is strictest on iOS, where going over the limit gives a blank image', () => {
    expect(canvasLimitFor({ ios: true, mobile: true })).toEqual({
      maxSide: 16_384,
      maxArea: 67_108_864,
      fallbackArea: 16_777_216,
    });
    expect(canvasLimitFor({ ios: false, mobile: false }).maxArea).toBe(268_435_456);
  });
});

describe('checkCanvasSize', () => {
  const limit = { maxSide: 16_384, maxArea: 16_777_216, fallbackArea: 16_777_216 };

  it('accepts sizes inside the limit', () => {
    expect(checkCanvasSize({ width: 4096, height: 4096 }, limit)).toEqual({ ok: true });
  });

  it('suggests the largest size of the same ratio that fits', () => {
    expect(checkCanvasSize({ width: 8000, height: 6000 }, limit)).toEqual({
      ok: false,
      suggestion: { width: 4729, height: 3547 },
    });
    expect(checkCanvasSize({ width: 20_000, height: 100 }, limit)).toEqual({
      ok: false,
      suggestion: { width: 16_384, height: 81 },
    });
  });
});

describe('concurrencyFor', () => {
  it('uses one fewer than the cores, between 1 and 4', () => {
    expect(concurrencyFor({ mobile: false, hardwareConcurrency: 8, deviceMemory: 8 })).toBe(4);
    expect(concurrencyFor({ mobile: false, hardwareConcurrency: 4, deviceMemory: 8 })).toBe(3);
    expect(concurrencyFor({ mobile: false, hardwareConcurrency: 1 })).toBe(1);
    expect(concurrencyFor({ mobile: false })).toBe(1);
  });

  it('runs one job at a time on phones and low-memory devices', () => {
    expect(concurrencyFor({ mobile: true, hardwareConcurrency: 8, deviceMemory: 8 })).toBe(1);
    expect(concurrencyFor({ mobile: false, hardwareConcurrency: 8, deviceMemory: 4 })).toBe(1);
  });
});

describe('deviceEnvFrom', () => {
  it('spots iPhones, iPads in desktop mode, and Android phones', () => {
    expect(
      deviceEnvFrom({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15',
      }),
    ).toMatchObject({ ios: true, mobile: true });
    expect(
      deviceEnvFrom({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15',
        maxTouchPoints: 5,
      }),
    ).toMatchObject({ ios: true, mobile: true });
    expect(
      deviceEnvFrom({
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36',
        hardwareConcurrency: 8,
      }),
    ).toMatchObject({ ios: false, mobile: true, hardwareConcurrency: 8 });
  });

  it('treats a Mac without touch as a desktop', () => {
    expect(
      deviceEnvFrom({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
        maxTouchPoints: 0,
        hardwareConcurrency: 10,
        deviceMemory: 8,
      }),
    ).toEqual({ ios: false, mobile: false, hardwareConcurrency: 10, deviceMemory: 8 });
  });

  it('trusts userAgentData.mobile when the browser offers it', () => {
    expect(
      deviceEnvFrom({
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
        userAgentData: { mobile: true },
      }).mobile,
    ).toBe(true);
  });
});
