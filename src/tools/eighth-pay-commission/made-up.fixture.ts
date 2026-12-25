import { mulDivRound } from '@/lib/calculator/money';
import type { LevelKey, Official } from './rates';

/**
 * Figures for the tests, made up so that every stage can be tried before there is anything official.
 * They stand for nothing. Never copy them into rates.ts.
 */

/** Each level's first cell, and as many cells as today. */
const LEVELS: Record<LevelKey, [entry: number, cells: number]> = {
  '1': [40_000, 40],
  '2': [43_000, 40],
  '3': [46_000, 40],
  '4': [54_000, 40],
  '5': [62_000, 40],
  '6': [75_000, 40],
  '7': [95_000, 40],
  '8': [101_000, 40],
  '9': [112_000, 40],
  '10': [118_000, 40],
  '11': [143_000, 39],
  '12': [166_000, 34],
  '13': [259_000, 20],
  '13A': [276_000, 18],
  '14': [303_000, 15],
  '15': [383_000, 8],
  '16': [432_000, 4],
  '17': [473_000, 1],
  '18': [525_000, 1],
};

const MATRIX = Object.fromEntries(
  Object.entries(LEVELS).map(([key, [entry, count]]) => {
    const cells = [entry];
    while (cells.length < count) cells.push(mulDivRound(cells.at(-1)!, 103, 10_000) * 100);
    return [key, cells];
  }),
) as Record<LevelKey, number[]>;

export const RECOMMENDED: Official = {
  reported: '2027-05-03',
  source: { label: 'Made-up report', href: 'https://example.com/report.pdf' },
  factor: 2.1,
  pensionFactor: 2.05,
  matrix: MATRIX,
  hra: {
    steps: [
      { daFrom: 0, rates: { X: 20, Y: 14, Z: 7 } },
      { daFrom: 25, rates: { X: 24, Y: 16, Z: 8 } },
    ],
    floor: { X: 9_000, Y: 6_000, Z: 3_000 },
    from: '2026-07-01',
  },
  startsOn: '2026-01-01',
};

export const APPROVED: Official = { ...RECOMMENDED, approved: '2027-11-10' };
export const NOTIFIED: Official = { ...APPROVED, notified: '2027-12-01' };

/** A report that says as little as it can. */
export const BARE: Official = {
  ...RECOMMENDED,
  pensionFactor: null,
  matrix: null,
  hra: null,
  startsOn: null,
};

/** A factor for each level: 2 at the bottom, 2.2 from level 10 on. */
export const BY_LEVEL: Official = {
  ...RECOMMENDED,
  factor: Object.fromEntries(
    Object.keys(LEVELS).map((key) => [key, parseInt(key) >= 10 ? 2.2 : 2]),
  ) as Record<LevelKey, number>,
};
