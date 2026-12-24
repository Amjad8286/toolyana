import { describe, expect, it } from 'vitest';
import { fromMinor, mulDivCeil, mulDivRound, percentOfMinor, rateToMilli, toMinor } from './money';

describe('toMinor and fromMinor', () => {
  it('turns rupees into whole paise without float error', () => {
    expect(toMinor(951.43)).toBe(95_143);
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(toMinor(999)).toBe(99_900);
    expect(fromMinor(95_143)).toBe(951.43);
  });
});

describe('mulDivRound', () => {
  it('rounds halves up, exactly', () => {
    expect(mulDivRound(1, 1, 2)).toBe(1);
    expect(mulDivRound(5, 1, 10)).toBe(1);
    expect(mulDivRound(4, 1, 10)).toBe(0);
    expect(mulDivRound(99_900, 100_000, 105_000)).toBe(95_143);
  });

  it('stays exact past 2^53 in the middle of the sum', () => {
    // ₹1 lakh crore in paise at 40%: the product is above 2^53, the answer is not.
    expect(mulDivRound(1e14, 40_000, 100_000)).toBe(4e13);
    expect(mulDivRound(9_007_199_254_740_991, 3, 3)).toBe(9_007_199_254_740_991);
  });

  it('keeps the sign of negative amounts and never returns -0', () => {
    expect(mulDivRound(-15, 1, 10)).toBe(-2);
    expect(Object.is(mulDivRound(-1, 1, 10), 0)).toBe(true);
  });

  it('refuses fractions and a zero divisor', () => {
    expect(() => mulDivRound(1.5, 1, 1)).toThrow(RangeError);
    expect(() => mulDivRound(1, 1, 0)).toThrow(RangeError);
  });
});

describe('rates', () => {
  it('holds rates in thousandths of a percent', () => {
    expect(rateToMilli(18)).toBe(18_000);
    expect(rateToMilli(0.25)).toBe(250);
    expect(rateToMilli(0.125)).toBe(125);
  });

  it('takes a percentage of an amount in paise', () => {
    expect(percentOfMinor(1_000_000, rateToMilli(9))).toBe(90_000);
    // 2.5% of ₹951.43 is 23.78575: 23.79.
    expect(percentOfMinor(95_143, rateToMilli(2.5))).toBe(2_379);
  });
});

describe('mulDivCeil', () => {
  it('rounds any fraction up', () => {
    // 10% of ₹57,702 is ₹5,770.20: ₹5,771.
    expect(mulDivCeil(57_702, 10, 100)).toBe(5_771);
    expect(mulDivCeil(57_700, 10, 100)).toBe(5_770);
    expect(mulDivCeil(1, 1, 3)).toBe(1);
    expect(mulDivCeil(0, 7, 3)).toBe(0);
  });

  it('stays exact beyond 2^53 in the middle', () => {
    expect(mulDivCeil(9_007_199_254_740_991, 3, 3)).toBe(9_007_199_254_740_991);
  });

  it('refuses negatives, fractions and a zero divisor', () => {
    expect(() => mulDivCeil(-1, 1, 1)).toThrow(RangeError);
    expect(() => mulDivCeil(1.5, 1, 1)).toThrow(RangeError);
    expect(() => mulDivCeil(1, 1, 0)).toThrow(RangeError);
  });
});
