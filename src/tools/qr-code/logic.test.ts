import { describe, expect, it } from 'vitest';
import { makeQr, pngSize, printSize, svgUnit } from './logic';

describe('makeQr', () => {
  it('repairs more damage when a logo covers a part', () => {
    const text = 'https://example.com/';
    expect(makeQr(text, false)!.size).toBe(25);
    expect(makeQr(text, true)!.size).toBe(29);
  });

  it('gives up some of that for long text, but not under a logo', () => {
    expect(makeQr('x'.repeat(2331), false)!.size).toBe(177);
    // One letter more, and the code is smaller: it spends less of itself on repairs.
    expect(makeQr('x'.repeat(2332), false)!.size).toBe(161);
    expect(makeQr('x'.repeat(2954), false)).toBeNull();
    expect(makeQr('x'.repeat(1273), true)!.size).toBe(177);
    expect(makeQr('x'.repeat(1274), true)).toBeNull();
  });
});

describe('pngSize', () => {
  it('has whole pixels for each square, as close to the wanted width as that allows', () => {
    // 25 squares and a margin of 4 on each side are 33.
    expect(pngSize(25, false, 1000)).toMatchObject({ pixels: 30, width: 990 });
    expect(pngSize(25, false, 500)).toMatchObject({ pixels: 15, width: 495 });
    expect(pngSize(177, false, 500)).toMatchObject({ pixels: 3, width: 555 });
    expect(pngSize(177, false, 2000)).toMatchObject({ pixels: 11, width: 2035 });
  });
});

describe('the size that a file says it is', () => {
  /** In millimetres, with the margin. */
  const png = (size: number, forTills: boolean, wanted: number) =>
    pngSize(size, forTills, wanted).unit * (size + 8);
  const svg = (size: number, forTills: boolean) => svgUnit(size, forTills) * (size + 8);

  it('is 5 cm for an SVG, and 300 dots an inch for a PNG', () => {
    expect(svg(25, false)).toBeCloseTo(50);
    expect(png(25, false, 1000)).toBeCloseTo((990 / 300) * 25.4);
  });

  it('is never less than the code needs in print', () => {
    expect(svg(177, false)).toBeCloseTo(74);
    expect(png(177, false, 500)).toBeCloseTo(74);
    expect(png(177, false, 2000)).toBeCloseTo((2035 / 300) * 25.4);
    // 105 squares of 0.495 mm are 5.2 cm.
    expect(svg(97, true)).toBeCloseTo(52);
    expect(png(97, true, 500)).toBeCloseTo(52);
  });
});

describe('printSize', () => {
  it('is 2 cm for short content, and grows with the number of squares', () => {
    expect(printSize(25, false)).toEqual({ mm: 20, cm: '2', inches: '0.8' });
    expect(printSize(41, false)).toEqual({ mm: 20, cm: '2', inches: '0.8' });
    // 185 squares of 0.4 mm are 7.4 cm.
    expect(printSize(177, false)).toEqual({ mm: 74, cm: '7.4', inches: '3' });
    expect(printSize(57, false)).toEqual({ mm: 26, cm: '2.6', inches: '1.1' });
  });

  it('has squares of half a millimetre for tills', () => {
    // 37 squares of 0.495 mm are 1.83 cm, and 41 are 2.03.
    expect(printSize(29, true)).toEqual({ mm: 20, cm: '2', inches: '0.8' });
    expect(printSize(33, true)).toEqual({ mm: 21, cm: '2.1', inches: '0.9' });
  });
});
