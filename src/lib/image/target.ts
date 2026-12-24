/**
 * Compressing to a target size. The quality is binary-searched with at most `QUALITY_TRIES`
 * encodes. When even the lowest acceptable quality is too big, the image is made smaller in up to
 * `SCALE_TRIES` steps. The target is a maximum; when it can't be met, the smallest result is
 * returned and marked as missed.
 */

export const QUALITY_TRIES = 8;
export const SCALE_TRIES = 6;
/** The lowest quality worth keeping, in percent: below it, photos break up into blocks. */
export const QUALITY_FLOOR = 40;
/** The highest quality tried, in percent: above it, files grow fast with no visible gain. */
export const QUALITY_CEILING = 92;

export interface Encoded<T> {
  result: T;
  bytes: number;
}

export interface TargetSearch<T> {
  /** Encodes at `quality` (0–1) and `scale` (0–1 of the full size). */
  encode: (quality: number, scale: number) => Promise<Encoded<T>>;
  maxBytes: number;
  /** The smallest scale allowed, so a result never becomes a speck. 1 means never shrink. */
  minScale: number;
}

export interface TargetOutcome<T> extends Encoded<T> {
  quality: number;
  scale: number;
  /** The result is at most `maxBytes`. */
  met: boolean;
}

export async function searchTargetSize<T>({
  encode,
  maxBytes,
  minScale,
}: TargetSearch<T>): Promise<TargetOutcome<T>> {
  const attempt = async (percent: number, scale: number): Promise<TargetOutcome<T>> => {
    const quality = percent / 100;
    const { result, bytes } = await encode(quality, scale);
    return { result, bytes, quality, scale, met: bytes <= maxBytes };
  };

  const best = await attempt(QUALITY_CEILING, 1);
  if (best.met) return best;

  const floor = await attempt(QUALITY_FLOOR, 1);
  if (floor.met) {
    // The highest whole percent that fits lies in [lo, hi).
    let lo = QUALITY_FLOOR;
    let hi = QUALITY_CEILING;
    let fit = floor;
    for (let tries = 2; tries < QUALITY_TRIES && hi - lo > 1; tries++) {
      const mid = Math.floor((lo + hi) / 2);
      const trial = await attempt(mid, 1);
      if (trial.met) {
        lo = mid;
        fit = trial;
      } else {
        hi = mid;
      }
    }
    return fit;
  }

  // Too big even at the lowest quality: shrink. Size follows the pixel count roughly, so each
  // step aims just under the target, and always shrinks by at least 10%.
  let smallest = floor;
  let current = floor;
  for (let step = 0; step < SCALE_TRIES && current.scale > minScale; step++) {
    const factor = Math.min(0.9, 0.95 * Math.sqrt(maxBytes / current.bytes));
    current = await attempt(QUALITY_FLOOR, Math.max(minScale, current.scale * factor));
    if (current.met) return current;
    if (current.bytes < smallest.bytes) smallest = current;
  }
  return smallest;
}
