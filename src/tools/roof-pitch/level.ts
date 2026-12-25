/**
 * The maths for measuring a slope with a phone's motion sensors. The browser reports how the
 * phone is turned (`beta` front to back, `gamma` side to side, in degrees); from those comes the
 * direction of "up" in the phone's own frame. The phone's tilt is the angle between that and the
 * phone's own up (its screen's normal), or, once zeroed on a level surface, the "up" it saw
 * there, which takes out a case or a camera bump. Readings are averaged as directions.
 */

export type Vector = readonly [number, number, number];

export interface Sample {
  /** Milliseconds, from performance.now(). */
  t: number;
  up: Vector;
}

export interface Reading {
  /** Degrees from level. */
  angle: number;
  /** The furthest any reading was from the average, in degrees: how still the phone was. */
  spread: number;
  count: number;
}

/** Fewest readings for an angle: about a tenth of a second at the usual 60 a second. */
export const MIN_SAMPLES = 5;

/** The readings used for a tap: from 1.8 s to 0.3 s before it, before the finger lands. */
export const WINDOW = { from: 1800, to: 300 } as const;

const RAD = Math.PI / 180;

/** Up, in the phone's frame, for a W3C DeviceOrientation beta and gamma. */
export function upVector(beta: number, gamma: number): Vector {
  const b = beta * RAD;
  const g = gamma * RAD;
  return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
}

const length = ([x, y, z]: Vector) => Math.hypot(x, y, z);

/** Degrees between two directions, 0 to 90: screen up or screen down reads the same. */
function between(a: Vector, b: Vector): number {
  const la = length(a);
  const lb = length(b);
  if (la === 0 || lb === 0) return 0;
  const cos = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb);
  return Math.acos(Math.min(1, cos)) / RAD;
}

const SCREEN_NORMAL: Vector = [0, 0, 1];

/** The phone's tilt from level, measured from `zero` when there is one. */
export function tiltOf(up: Vector, zero: Vector | null = null): number {
  return between(up, zero ?? SCREEN_NORMAL);
}

/** The average direction, or null for no readings. */
export function meanDirection(vectors: readonly Vector[]): Vector | null {
  if (vectors.length === 0) return null;
  let x = 0;
  let y = 0;
  let z = 0;
  for (const v of vectors) {
    const l = length(v) || 1;
    x += v[0] / l;
    y += v[1] / l;
    z += v[2] / l;
  }
  const l = Math.hypot(x, y, z);
  return l === 0 ? null : [x / l, y / l, z / l];
}

/** The readings from before a tap at `now`. */
export function steadySamples(samples: readonly Sample[], now: number): Sample[] {
  return samples.filter((s) => s.t >= now - WINDOW.from && s.t <= now - WINDOW.to);
}

/** The averaged angle of some readings, and how still they were. */
export function reading(samples: readonly Sample[], zero: Vector | null): Reading | null {
  if (samples.length < MIN_SAMPLES) return null;
  const mean = meanDirection(samples.map((s) => s.up));
  if (!mean) return null;
  let spread = 0;
  for (const s of samples) spread = Math.max(spread, between(s.up, mean));
  return { angle: tiltOf(mean, zero), spread, count: samples.length };
}
