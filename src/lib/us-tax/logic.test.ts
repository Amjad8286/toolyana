import { describe, expect, it } from 'vitest';
import {
  baseDeduction,
  bracketTax,
  limitedDeduction,
  phaseOut,
  seniorDeduction,
  taxSaved,
} from './logic';
import { DEDUCTIONS, TAX_YEARS, yearRules, type FilingStatus, type TaxYear } from './rates';
import { bracketWorking, usd, usDate } from './text';

const cents = (dollars: number) => Math.round(dollars * 100);

/**
 * The tax at each bracket top, as printed in the Revenue Procedures ("$5,800 plus 22% of the
 * excess over $50,400"): Rev. Proc. 2024-40 for 2025, 2025-32 for 2026 and 2026-35 for 2027.
 */
const PUBLISHED: Record<'2025' | '2026' | '2027', Record<FilingStatus, [number, number][]>> = {
  '2025': {
    mfj: [
      [23_850, 2_385],
      [96_950, 11_157],
      [206_700, 35_302],
      [394_600, 80_398],
      [501_050, 114_462],
      [751_600, 202_154.5],
    ],
    hoh: [
      [17_000, 1_700],
      [64_850, 7_442],
      [103_350, 15_912],
      [197_300, 38_460],
      [250_500, 55_484],
      [626_350, 187_031.5],
    ],
    single: [
      [11_925, 1_192.5],
      [48_475, 5_578.5],
      [103_350, 17_651],
      [197_300, 40_199],
      [250_525, 57_231],
      [626_350, 188_769.75],
    ],
    mfs: [
      [11_925, 1_192.5],
      [48_475, 5_578.5],
      [103_350, 17_651],
      [197_300, 40_199],
      [250_525, 57_231],
      [375_800, 101_077.25],
    ],
  },
  '2026': {
    mfj: [
      [24_800, 2_480],
      [100_800, 11_600],
      [211_400, 35_932],
      [403_550, 82_048],
      [512_450, 116_896],
      [768_700, 206_583.5],
    ],
    hoh: [
      [17_700, 1_770],
      [67_450, 7_740],
      [105_700, 16_155],
      [201_750, 39_207],
      [256_200, 56_631],
      [640_600, 191_171],
    ],
    single: [
      [12_400, 1_240],
      [50_400, 5_800],
      [105_700, 17_966],
      [201_775, 41_024],
      [256_225, 58_448],
      [640_600, 192_979.25],
    ],
    mfs: [
      [12_400, 1_240],
      [50_400, 5_800],
      [105_700, 17_966],
      [201_775, 41_024],
      [256_225, 58_448],
      [384_350, 103_291.75],
    ],
  },
  '2027': {
    mfj: [
      [25_600, 2_560],
      [104_050, 11_974],
      [218_250, 37_098],
      [416_650, 84_714],
      [529_100, 120_698],
      [793_650, 213_290.5],
    ],
    hoh: [
      [18_250, 1_825],
      [69_650, 7_993],
      [109_100, 16_672],
      [208_300, 40_480],
      [264_550, 58_480],
      [661_350, 197_360],
    ],
    single: [
      [12_800, 1_280],
      [52_025, 5_987],
      [109_125, 18_549],
      [208_325, 42_357],
      [264_550, 60_349],
      [661_375, 199_237.75],
    ],
    mfs: [
      [12_800, 1_280],
      [52_025, 5_987],
      [109_125, 18_549],
      [208_325, 42_357],
      [264_550, 60_349],
      [396_825, 106_645.25],
    ],
  },
};

describe('federal income tax by the brackets', () => {
  for (const [year, statuses] of Object.entries(PUBLISHED)) {
    for (const [status, rows] of Object.entries(statuses)) {
      it(`matches the published tax at every bracket top: ${year}, ${status}`, () => {
        const rules = yearRules(year as TaxYear);
        const tops = rules.tops[status as FilingStatus];
        expect(tops).toEqual(rows.map(([top]) => top));
        for (const [top, tax] of rows) {
          expect(bracketTax(cents(top), tops).tax).toBe(cents(tax));
        }
      });
    }
  }

  it('taxes the dollar above a top at the next rate', () => {
    const tops = yearRules('2026').tops.single;
    expect(bracketTax(cents(12_401), tops).tax).toBe(cents(1_240.12));
    expect(bracketTax(cents(640_601), tops).tax).toBe(cents(192_979.62));
    expect(bracketTax(cents(1_000_000), tops).tax).toBe(cents(192_979.25 + 0.37 * 359_400));
  });

  it('rounds the tax to the cent once, at the end', () => {
    const tops = yearRules('2026').tops.single;
    // 10% of 5 cents is half a cent: rounded up.
    expect(bracketTax(5, tops).tax).toBe(1);
    expect(bracketTax(4, tops).tax).toBe(0);
    expect(bracketTax(0, tops).tax).toBe(0);
    expect(bracketTax(0, tops).lines).toEqual([]);
  });

  it('lists the income taxed at each rate', () => {
    const { lines } = bracketTax(cents(48_900), yearRules('2026').tops.single);
    expect(lines).toEqual([
      { from: 0, to: cents(12_400), rate: 10, tax: cents(1_240) },
      { from: cents(12_400), to: cents(48_900), rate: 12, tax: cents(4_380) },
    ]);
  });
});

describe('each year’s figures', () => {
  it('uses each year’s amounts', () => {
    expect(yearRules('2025').standardDeduction).toEqual({
      single: 15_750,
      mfj: 31_500,
      hoh: 23_625,
      mfs: 15_750,
    });
    expect(yearRules('2026').standardDeduction).toEqual({
      single: 16_100,
      mfj: 32_200,
      hoh: 24_150,
      mfs: 16_100,
    });
    expect(yearRules('2027').standardDeduction).toEqual({
      single: 16_600,
      mfj: 33_200,
      hoh: 24_925,
      mfs: 16_600,
    });
  });

  it('has no published entry of its own', () => {
    expect(TAX_YEARS.map((entry) => entry.value.year)).toEqual(['2025', '2026', '2027']);
    expect(DEDUCTIONS.effectiveTo).toBe('2028-12-31');
  });
});

describe('the income phase-outs', () => {
  it('counts the steps and the income over the threshold', () => {
    const rule = DEDUCTIONS.value.tips;
    expect(phaseOut(cents(162_500), rule, false)).toEqual({
      over: cents(12_500),
      steps: 12,
      cut: cents(1_200),
    });
    expect(phaseOut(cents(149_000), rule, false)).toEqual({ over: 0, steps: 0, cut: 0 });
    expect(phaseOut(cents(110_500), DEDUCTIONS.value.car, false)).toEqual({
      over: cents(10_500),
      steps: 11,
      cut: cents(2_200),
    });
  });

  it('cuts $7,000 of car loan interest to $2,000 at $124,200 (§ 1.163-16(h)(3), Example 2)', () => {
    expect(limitedDeduction(cents(7_000), DEDUCTIONS.value.car, cents(124_200), false)).toEqual({
      amount: cents(7_000),
      limit: cents(10_000),
      capped: cents(7_000),
      over: cents(24_200),
      steps: 25,
      phaseOut: cents(5_000),
      deduction: cents(2_000),
    });
  });

  it('allows $10,000 on a joint return that paid $6,000 and $5,000 (Example 1)', () => {
    const { capped, deduction } = limitedDeduction(
      cents(6_000 + 5_000),
      DEDUCTIONS.value.car,
      cents(150_000),
      true,
    );
    expect([capped, deduction]).toEqual([cents(10_000), cents(10_000)]);
  });

  it('never takes off more than the deduction', () => {
    const line = limitedDeduction(cents(3_000), DEDUCTIONS.value.car, cents(500_000), false);
    expect([line.phaseOut, line.deduction]).toEqual([cents(3_000), 0]);
  });

  it('cuts the senior deduction for each person, by 6% of the income over the line', () => {
    expect(seniorDeduction(1, cents(95_000), false).deduction).toBe(cents(4_800));
    expect(seniorDeduction(2, cents(160_000), true)).toMatchObject({
      amount: cents(12_000),
      over: cents(10_000),
      phaseOut: cents(1_200),
      deduction: cents(10_800),
    });
    expect(seniorDeduction(1, cents(175_000), false).deduction).toBe(0);
    expect(seniorDeduction(2, cents(250_000), true).deduction).toBe(0);
    expect(seniorDeduction(0, cents(50_000), false).deduction).toBe(0);
  });
});

describe('the standard deduction and the tax with it', () => {
  const rules = yearRules('2026');
  const plain = { rules, itemized: 0, otherDeductions: 0 };

  it('adds the extra for each person 65 or over', () => {
    const one = baseDeduction({ ...plain, status: 'single', persons65: 1 });
    expect(one).toMatchObject({
      baseStandard: cents(16_100),
      extra65: cents(2_050),
      standardDeduction: cents(18_150),
      deductionUsed: cents(18_150),
      itemizing: false,
    });
    const both = baseDeduction({ ...plain, status: 'mfj', persons65: 2 });
    expect(both.standardDeduction).toBe(cents(32_200 + 2 * 1_650));
  });

  it('uses itemized deductions only when they are bigger', () => {
    const bigger = baseDeduction({ ...plain, status: 'single', persons65: 0, itemized: 2_000_000 });
    expect(bigger).toMatchObject({ itemizing: true, deductionUsed: cents(20_000) });
    const equal = baseDeduction({ ...plain, status: 'single', persons65: 0, itemized: 1_610_000 });
    expect(equal).toMatchObject({ itemizing: false, deductionUsed: cents(16_100) });
  });

  it('works out the tax without and with a deduction', () => {
    const base = baseDeduction({ ...plain, status: 'single', persons65: 0 });
    const tops = rules.tops.single;
    const change = taxSaved({ magi: cents(65_000), base, tops, deduction: cents(10_200) });
    expect(change.before).toMatchObject({ taxable: cents(48_900), tax: cents(5_620), rate: 12 });
    expect(change.after).toMatchObject({ taxable: cents(38_700), tax: cents(4_396), rate: 12 });
    expect(change.saved).toBe(cents(1_224));
    // Taxable income never goes below zero.
    const low = taxSaved({ magi: cents(10_000), base, tops, deduction: cents(5_000) });
    expect([low.before.taxable, low.after.taxable, low.saved]).toEqual([0, 0, 0]);
    expect(low.before.rate).toBe(0);
  });
});

describe('the words', () => {
  it('writes amounts, dates and bracket sums the American way', () => {
    expect(usd(122_400)).toBe('$1,224');
    expect(usd(599_994)).toBe('$5,999.94');
    expect(usDate('1962-01-02')).toBe('January 2, 1962');
    const { lines } = bracketTax(cents(48_900), yearRules('2026').tops.single);
    expect(bracketWorking(lines)).toBe('10% of $12,400 + 12% of $36,500');
    expect(bracketWorking([])).toBe('no taxable income');
  });
});
