import { describe, expect, it } from 'vitest';
import {
  calculateTrump,
  firstYears,
  growthEnds,
  startYear,
  type TrumpInput,
  type TrumpResult,
} from './logic';

const INPUT: TrumpInput = {
  born: '2026',
  pilot: true,
  firstYear: '2027',
  family: 1_200,
  employer: '',
  gift: '',
  rate: 7,
  inflation: 2.5,
};

const ok = (patch: Partial<TrumpInput> = {}): TrumpResult => {
  const outcome = calculateTrump({ ...INPUT, ...patch });
  if (outcome.status !== 'ok') throw new Error(`Expected a result, got ${outcome.status}`);
  return outcome.result;
};
const errors = (patch: Partial<TrumpInput>) => {
  const outcome = calculateTrump({ ...INPUT, ...patch });
  if (outcome.status !== 'invalid') throw new Error(`Expected errors, got ${outcome.status}`);
  return outcome.errors;
};

describe('the growth period', () => {
  it('ends in the year the child turns 17: born in 2025, December 31, 2042 (Notice 2025-68)', () => {
    expect(growthEnds('2025')).toBe(2042);
    expect(growthEnds('2009')).toBe(2026);
    expect(growthEnds('2028')).toBe(2045);
  });

  it('takes money from 2026, or the year of birth, to the year it ends', () => {
    expect(firstYears('2009')).toEqual(['2026']);
    expect(firstYears('2011')).toEqual(['2026', '2027', '2028']);
    expect(firstYears('2028')[0]).toBe('2028');
    expect(firstYears('2028')).toHaveLength(18);
  });

  it('keeps the first year inside that range when the year of birth changes', () => {
    expect(startYear('2026', '2027')).toBe(2027);
    expect(startYear('2028', '2026')).toBe(2028);
    expect(startYear('2010', '2030')).toBe(2027);
  });
});

describe('the projection', () => {
  it('grows last year’s balance, then adds the year’s money (worked by hand)', () => {
    // Born in 2011, so 2026, 2027 and 2028, at 10%: 1,500; 1,650 + 1,500; 3,465 + 1,500.
    const r = ok({ born: '2011', firstYear: '2026', family: 1_000, employer: 500, rate: 10 });
    expect([r.first, r.end, r.years]).toEqual([2026, 2028, 3]);
    expect(r.balance).toBe(496_500);
    expect(r.paidIn).toEqual({ family: 300_000, employer: 150_000, pilot: 0, gift: 0 });
    expect(r.growth).toBe(46_500);
    // Family money isn't taxed again. The employer's and the growth are.
    expect([r.untaxed, r.taxed]).toEqual([300_000, 196_500]);
  });

  it('matches an independent calculation for the example', () => {
    const r = ok();
    expect([r.years, r.balance, r.real]).toEqual([17, 3_996_043, 2_626_180]);
    expect(r.scenarios).toEqual([
      { rate: 4, balance: 3_031_000, real: 1_991_958 },
      { rate: 7, balance: 3_996_043, real: 2_626_180 },
      { rate: 10, balance: 5_324_865, real: 3_499_475 },
    ]);
  });

  it('carries on after 18 with nothing more paid in', () => {
    const r = ok();
    expect(r.later.map((l) => [l.age, l.year])).toEqual([
      [25, 2051],
      [30, 2056],
      [40, 2066],
      [60, 2086],
    ]);
    const chosen = r.later.map((l) => l.amounts[1]);
    expect(chosen).toEqual([
      { balance: 6_865_947, real: 3_703_427 },
      { balance: 9_629_846, real: 4_590_959 },
      { balance: 18_943_363, real: 7_055_088 },
      { balance: 73_304_839, real: 16_660_987 },
    ]);
    // The low and high cases at 60.
    expect(r.later.at(-1)!.amounts[0]).toEqual({ balance: 16_368_901, real: 3_720_383 });
    expect(r.later.at(-1)!.amounts[2]).toEqual({ balance: 320_770_330, real: 72_905_831 });
  });

  it('gives one year, never a negative length, to a teenager who turns 17 in it', () => {
    const r = ok({ born: '2009', firstYear: '2027', family: 2_000 });
    expect([r.first, r.end, r.years]).toEqual([2026, 2026, 1]);
    expect([r.balance, r.growth]).toEqual([200_000, 0]);
  });

  it('adds the $1,000 once, only for children born from 2025 to 2028', () => {
    for (const born of ['2025', '2028'] as const) expect(ok({ born }).paidIn.pilot).toBe(100_000);
    expect(ok({ born: '2024' }).paidIn.pilot).toBe(0);
    expect(ok({ pilot: false }).paidIn.pilot).toBe(0);
    // Nothing else paid in: $1,000 × 1.07^16.
    expect(ok({ family: '' }).balance).toBe(295_215);
  });

  it('counts a gift from a charity or state once, outside the yearly limit, and taxed later', () => {
    const r = ok({ family: 5_000, gift: 250, rate: 0 });
    expect(r.paidIn).toEqual({ family: 8_500_000, employer: 0, pilot: 100_000, gift: 25_000 });
    expect(r.taxed).toBe(125_000);
  });

  it('works with no growth and no inflation', () => {
    const r = ok({ rate: 0, inflation: 0 });
    expect([r.balance, r.growth, r.real]).toEqual([2_140_000, 0, 2_140_000]);
    // Never below 0%: the low case is the chosen one, so it isn't listed twice.
    expect(r.scenarios.map((s) => s.rate)).toEqual([0, 3]);
    expect(r.chosen).toBe(0);
    expect(ok({ rate: 2 }).scenarios.map((s) => s.rate)).toEqual([0, 2, 5]);
  });

  it('treats a blank inflation rate as none', () => {
    const r = ok({ inflation: '' });
    expect(r.real).toBe(r.balance);
  });
});

describe('what is typed', () => {
  it('waits for a return, and for something to be paid in', () => {
    expect(calculateTrump({ ...INPUT, rate: '' }).status).toBe('empty');
    expect(calculateTrump({ ...INPUT, pilot: false, family: '' }).status).toBe('empty');
    expect(calculateTrump({ ...INPUT, born: '2020', family: 0 }).status).toBe('empty');
  });

  it('names the $5,000 and $2,500 limits instead of cutting the money', () => {
    expect(errors({ family: 4_000, employer: 2_000 })).toEqual({
      family: 'Family and employer money can’t be more than $5,000 a year together.',
    });
    expect(errors({ family: 5_001 }).family).toMatch(/\$5,000/);
    expect(errors({ employer: 2_501 })).toEqual({
      employer: 'An employer can put in up to $2,500 a year for each employee.',
    });
    expect(ok({ family: 2_500, employer: 2_500 }).paidIn.employer).toBe(4_250_000);
  });

  it('keeps the rates and the gift to sensible sizes', () => {
    expect(errors({ rate: 21 }).rate).toBe('Enter a return from 0% to 20% a year.');
    expect(errors({ inflation: 11 }).inflation).toBe('Enter a rate from 0% to 10% a year.');
    expect(errors({ gift: 1e10 }).gift).toMatch(/\$0 to/);
  });
});
