import { describe, expect, it } from 'vitest';
import { placeFor, scrollStep, shiftsFor, type Box } from './sorting';

/** Three rows of different heights, 8 apart. */
const LIST: Box[] = [
  { x: 0, y: 100, width: 300, height: 60 },
  { x: 0, y: 168, width: 300, height: 100 },
  { x: 0, y: 276, width: 300, height: 60 },
];
/** Two rows of three cells, 10 apart. */
const GRID: Box[] = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: (i % 3) * 110,
  y: Math.floor(i / 3) * 160,
  width: 100,
  height: 150,
}));

describe('placeFor', () => {
  it('in a list, changes place when the middle passes the middle of another', () => {
    const to = (dy: number, from = 0) => placeFor('list', LIST, from, { x: 0, y: dy });
    expect(to(0)).toBe(0);
    expect(to(87)).toBe(0);
    expect(to(89)).toBe(1);
    expect(to(177)).toBe(2);
    expect(to(5000)).toBe(2);
    expect(to(-87, 2)).toBe(2);
    expect(to(-89, 2)).toBe(1);
    expect(to(-5000, 2)).toBe(0);
  });

  it('in a grid, takes the nearest cell', () => {
    const to = (x: number, y: number, from = 0) => placeFor('grid', GRID, from, { x, y });
    expect(to(10, 10)).toBe(0);
    expect(to(60, 0)).toBe(1);
    expect(to(110, 170)).toBe(4);
    expect(to(-500, 900, 5)).toBe(3);
  });
});

describe('scrollStep', () => {
  const open = { top: 64, bottom: 700 };
  const step = (y: number, list = { top: -1000, bottom: 2000 }) => scrollStep(y, open, list);

  it('scrolls faster the closer to the edge, and not at all in between', () => {
    expect(step(400)).toBe(0);
    expect(step(609)).toBe(0);
    expect(step(620)).toBeGreaterThan(0);
    expect(step(690)).toBeGreaterThan(step(620));
    expect(step(5000)).toBe(14);
    expect(step(100)).toBeLessThan(0);
    expect(step(-50)).toBe(-14);
  });

  it('stops where the list ends', () => {
    expect(step(699, { top: -1000, bottom: 600 })).toBe(0);
    expect(step(699, { top: -1000, bottom: 687 })).toBe(3);
    expect(step(65, { top: 90, bottom: 2000 })).toBe(0);
    expect(step(65, { top: 78, bottom: 2000 })).toBe(-2);
  });
});

describe('shiftsFor', () => {
  it('in a list, closes the gap and opens one as tall as what is held', () => {
    expect(shiftsFor('list', LIST, 0, 2)).toEqual([
      { x: 0, y: 176 },
      { x: 0, y: -68 },
      { x: 0, y: -68 },
    ]);
    expect(shiftsFor('list', LIST, 2, 0)).toEqual([
      { x: 0, y: 68 },
      { x: 0, y: 68 },
      { x: 0, y: -176 },
    ]);
    expect(shiftsFor('list', LIST, 1, 1)).toEqual(LIST.map(() => ({ x: 0, y: 0 })));
  });

  it('in a grid, moves each cell to its neighbour’s place, also across rows', () => {
    expect(shiftsFor('grid', GRID, 1, 3)).toEqual([
      { x: 0, y: 0 },
      { x: -110, y: 160 },
      { x: -110, y: 0 },
      { x: 220, y: -160 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });
});
