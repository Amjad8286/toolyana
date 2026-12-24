import { describe, expect, it } from 'vitest';
import { QUALITY_TRIES, SCALE_TRIES, searchTargetSize } from './target';

/**
 * A fake encoder: size grows with quality and with the number of pixels, like a real one. It
 * records every call, so tests can count encodes.
 */
function fakeEncoder(bytesAt: (quality: number, scale: number) => number) {
  const calls: { quality: number; scale: number }[] = [];
  const encode = async (quality: number, scale: number) => {
    calls.push({ quality, scale });
    const bytes = Math.round(bytesAt(quality, scale));
    return { result: { quality, scale }, bytes };
  };
  return { calls, encode };
}

/** 100 KB at quality 1 and full size, falling linearly with quality and with area. */
const photo = (q: number, s: number) => 100_000 * s * s * (0.1 + 0.9 * q);

describe('searchTargetSize', () => {
  it('stops after one encode when the highest quality already fits', async () => {
    const { calls, encode } = fakeEncoder(photo);
    const out = await searchTargetSize({ encode, maxBytes: 200_000, minScale: 0.1 });
    expect(out).toMatchObject({ met: true, quality: 0.92, scale: 1 });
    expect(calls).toHaveLength(1);
  });

  it('finds the highest whole-percent quality that fits, within 8 encodes', async () => {
    const { calls, encode } = fakeEncoder(photo);
    const out = await searchTargetSize({ encode, maxBytes: 60_000, minScale: 0.1 });
    // 100,000 × (0.1 + 0.9q) ≤ 60,000 → q ≤ 0.5555…
    expect(out).toMatchObject({ met: true, quality: 0.55, scale: 1 });
    expect(out.bytes).toBeLessThanOrEqual(60_000);
    expect(calls.length).toBeLessThanOrEqual(QUALITY_TRIES);
  });

  it('makes the image smaller when even the lowest quality is too big', async () => {
    const { calls, encode } = fakeEncoder(photo);
    const out = await searchTargetSize({ encode, maxBytes: 20_000, minScale: 0.05 });
    expect(out.met).toBe(true);
    expect(out.quality).toBe(0.4);
    expect(out.scale).toBeLessThan(1);
    expect(out.bytes).toBeLessThanOrEqual(20_000);
    // Not much smaller than needed: 46,000 × s² ≤ 20,000 → s ≤ 0.659.
    expect(out.scale).toBeGreaterThan(0.5);
    expect(calls.length).toBeLessThanOrEqual(2 + SCALE_TRIES);
  });

  it('returns the smallest result, marked as missed, when the target cannot be reached', async () => {
    const { calls, encode } = fakeEncoder((q, s) => 5_000 + photo(q, s));
    const out = await searchTargetSize({ encode, maxBytes: 4_000, minScale: 0.2 });
    expect(out.met).toBe(false);
    expect(out.scale).toBe(0.2);
    expect(out.bytes).toBe(
      Math.min(...calls.map((c) => Math.round(5_000 + photo(c.quality, c.scale)))),
    );
    expect(calls.length).toBeLessThanOrEqual(2 + SCALE_TRIES);
  });

  it('never makes an image smaller than its minimum scale', async () => {
    const { calls, encode } = fakeEncoder(photo);
    await searchTargetSize({ encode, maxBytes: 10, minScale: 0.5 });
    expect(Math.min(...calls.map((c) => c.scale))).toBe(0.5);
  });

  it('does not shrink an image that is already at its minimum scale', async () => {
    const { calls, encode } = fakeEncoder(photo);
    const out = await searchTargetSize({ encode, maxBytes: 10, minScale: 1 });
    expect(out).toMatchObject({ met: false, scale: 1, quality: 0.4 });
    expect(calls).toHaveLength(2);
  });
});
