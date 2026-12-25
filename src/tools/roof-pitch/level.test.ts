import { describe, expect, it } from 'vitest';
import {
  MIN_SAMPLES,
  meanDirection,
  reading,
  steadySamples,
  tiltOf,
  upVector,
  type Sample,
  type Vector,
} from './level';

/** Turns v by `deg` degrees about a unit axis (Rodrigues' formula). */
function rotate(v: Vector, axis: Vector, deg: number): Vector {
  const a = (deg * Math.PI) / 180;
  const [x, y, z] = v;
  const [u, w, k] = axis;
  const dot = u * x + w * y + k * z;
  const cross: Vector = [w * z - k * y, k * x - u * z, u * y - w * x];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    x * c + cross[0] * s + u * dot * (1 - c),
    y * c + cross[1] * s + w * dot * (1 - c),
    z * c + cross[2] * s + k * dot * (1 - c),
  ];
}

describe('the tilt from the motion sensors', () => {
  it('is zero for a phone lying flat, screen up or down', () => {
    const [x, y, z] = upVector(0, 0);
    expect(x).toBeCloseTo(0, 12);
    expect(y).toBeCloseTo(0, 12);
    expect(z).toBeCloseTo(1, 12);
    expect(tiltOf(upVector(0, 0))).toBeCloseTo(0, 10);
    expect(tiltOf(upVector(180, 0))).toBeCloseTo(0, 10);
  });

  it('is the angle of the board, whichever way the phone lies on it', () => {
    expect(tiltOf(upVector(30, 0))).toBeCloseTo(30, 10); // along the board
    expect(tiltOf(upVector(-30, 0))).toBeCloseTo(30, 10); // the other way up the board
    expect(tiltOf(upVector(0, 30))).toBeCloseTo(30, 10); // across it
    expect(tiltOf(upVector(-150, 0))).toBeCloseTo(30, 10); // screen down, under a rafter
    // Turned on the board: worked out separately as acos(cos 20° × cos 20°).
    expect(tiltOf(upVector(20, 20))).toBeCloseTo(27.9909, 4);
  });

  it('measures from a zero taken on a level surface, which takes out a camera bump', () => {
    // On the level surface, the bump tips the phone 1° about its own x axis.
    const zero = upVector(1, 0);
    expect(tiltOf(upVector(27.565, 0), zero)).toBeCloseTo(26.565, 10);
    expect(tiltOf(upVector(-25.565, 0), zero)).toBeCloseTo(26.565, 10);
    // Turned a quarter of the way round on the roof, so it slopes across the phone: the roof
    // turns the zero about an axis at right angles to it.
    const one = Math.PI / 180;
    const across: Vector = [0, Math.cos(one), -Math.sin(one)];
    const sideways = rotate(zero, across, 26.565);
    expect(tiltOf(sideways, zero)).toBeCloseTo(26.565, 10);
    expect(tiltOf(sideways)).not.toBeCloseTo(26.565, 2); // without the zero, the bump shows
  });
});

describe('averaging the readings', () => {
  const at = (t: number, beta: number): Sample => ({ t, up: upVector(beta, 0) });

  it('averages directions, not angles', () => {
    const mean = meanDirection([upVector(26, 0), upVector(27, 0)])!;
    expect(tiltOf(mean)).toBeCloseTo(26.5, 10);
    expect(meanDirection([])).toBeNull();
  });

  it('uses the readings from before the tap, leaving out the moment the finger lands', () => {
    const samples = Array.from({ length: 31 }, (_, i) => at(i * 100, 26));
    const kept = steadySamples(samples, 3000);
    expect(kept[0]!.t).toBe(1200);
    expect(kept.at(-1)!.t).toBe(2700);
    expect(kept).toHaveLength(16);
  });

  it('gives the average angle and how far the readings wandered', () => {
    const samples = Array.from({ length: 10 }, (_, i) => at(i, i % 2 === 0 ? 26 : 27));
    const r = reading(samples, null)!;
    expect(r.angle).toBeCloseTo(26.5, 8);
    expect(r.spread).toBeCloseTo(0.5, 8);
    expect(r.count).toBe(10);
  });

  it('needs a few readings before it gives an angle', () => {
    const few = Array.from({ length: MIN_SAMPLES - 1 }, (_, i) => at(i, 26));
    expect(reading(few, null)).toBeNull();
    expect(reading([...few, at(9, 26)], null)!.angle).toBeCloseTo(26, 10);
  });
});
