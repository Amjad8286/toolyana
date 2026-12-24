import { describe, expect, it } from 'vitest';
import { orientationTransform, withExifOrientation } from './orientation';

/** Where a stored pixel lands after the transform. */
function apply(m: readonly number[], x: number, y: number): [number, number] {
  const [a, b, c, d, e, f] = m as [number, number, number, number, number, number];
  return [a * x + c * y + e, b * x + d * y + f];
}

describe('orientationTransform', () => {
  // A 4×2 stored image. Each case says where its top-left and top-right corners must end up.
  const w = 4;
  const h = 2;
  const cases: [number, [number, number], [number, number], [number, number]][] = [
    // orientation, output size, stored (0,0) lands at, stored (w,0) lands at
    [1, [4, 2], [0, 0], [4, 0]],
    [2, [4, 2], [4, 0], [0, 0]],
    [3, [4, 2], [4, 2], [0, 2]],
    [4, [4, 2], [0, 2], [4, 2]],
    [5, [2, 4], [0, 0], [0, 4]],
    [6, [2, 4], [2, 0], [2, 4]],
    [7, [2, 4], [2, 4], [2, 0]],
    [8, [2, 4], [0, 4], [0, 0]],
  ];

  it.each(cases)('orientation %i maps the corners upright', (o, size, topLeft, topRight) => {
    const t = orientationTransform(o, w, h);
    expect([t.width, t.height]).toEqual(size);
    expect(apply(t.matrix, 0, 0)).toEqual(topLeft);
    expect(apply(t.matrix, w, 0)).toEqual(topRight);
  });

  it('treats unknown values as upright', () => {
    expect(orientationTransform(0, w, h)).toEqual(orientationTransform(1, w, h));
    expect(orientationTransform(9, w, h)).toEqual(orientationTransform(1, w, h));
  });
});

describe('withExifOrientation', () => {
  it('inserts an APP1 EXIF segment straight after the JPEG start marker', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xd9]);
    const out = withExifOrientation(jpeg, 6);
    expect([...out.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe1]);
    expect(String.fromCharCode(...out.slice(6, 10))).toBe('Exif');
    expect([...out.slice(-8)]).toEqual([...jpeg.slice(2)]);
    expect(out.length).toBe(jpeg.length + 36);
  });

  it('refuses bytes that are not a JPEG', () => {
    expect(() => withExifOrientation(Uint8Array.from([1, 2, 3]), 6)).toThrow();
  });
});
