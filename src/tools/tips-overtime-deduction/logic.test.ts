import { describe, expect, it } from 'vitest';
import {
  bracketTax,
  calculateTips,
  overtimePremium,
  phaseOut,
  type DeductionKey,
  type TipsInput,
  type TipsResult,
} from './logic';
import { DEDUCTIONS, TAX_YEARS, yearRules, type FilingStatus, type TaxYear } from './rates';

const cents = (dollars: number) => Math.round(dollars * 100);

const BASE: TipsInput = {
  year: '2026',
  status: 'single',
  magi: '',
  tips: '',
  otMethod: 'premium',
  otHours: '',
  otRate: '',
  otPremium: '',
  otHalf: '',
  otDouble: '',
  otW2: '',
  tippedJob: true,
  voluntaryTips: true,
  flsaOvertime: true,
  validSsn: true,
  carInterest: '',
  senior: false,
  spouseSenior: false,
  itemized: '',
  otherDeductions: '',
};

function ok(input: Partial<TipsInput>): TipsResult {
  const outcome = calculateTips({ ...BASE, ...input });
  if (outcome.status !== 'ok') throw new Error(`no result: ${JSON.stringify(outcome)}`);
  return outcome.result;
}

const line = (result: TipsResult, key: DeductionKey) =>
  result.deductions.find((d) => d.key === key)!;

describe('the worked examples', () => {
  it('single, 2026, MAGI $65,000, $8,000 tips, 200 overtime hours at $22', () => {
    const r = ok({ magi: 65_000, tips: 8_000, otMethod: 'hours', otHours: 200, otRate: 22 });
    expect(line(r, 'tips').deduction).toBe(cents(8_000));
    expect(line(r, 'overtime').deduction).toBe(cents(2_200));
    expect(r.total).toBe(cents(10_200));
    expect(r.before.taxable).toBe(cents(48_900));
    expect(r.before.tax).toBe(cents(5_620));
    expect(r.after.taxable).toBe(cents(38_700));
    expect(r.after.tax).toBe(cents(4_396));
    expect(r.saved).toBe(cents(1_224));
  });

  it('single, MAGI $200,000, $10,000 tips: $5,000', () => {
    const tips = line(ok({ magi: 200_000, tips: 10_000 }), 'tips');
    expect(tips.capped).toBe(cents(10_000));
    expect(tips.phaseOut).toBe(cents(5_000));
    expect(tips.deduction).toBe(cents(5_000));
  });

  it('single, MAGI $162,500, $30,000 overtime premium: $11,300', () => {
    const overtime = line(ok({ magi: 162_500, otPremium: 30_000 }), 'overtime');
    expect(overtime.capped).toBe(cents(12_500));
    expect(overtime.phaseOut).toBe(cents(1_200));
    expect(overtime.deduction).toBe(cents(11_300));
  });

  it('single, MAGI $110,500, $4,000 car loan interest: $1,800', () => {
    const car = line(ok({ magi: 110_500, carInterest: 4_000 }), 'car');
    expect(car.phaseOut).toBe(cents(2_200));
    expect(car.deduction).toBe(cents(1_800));
  });

  it('single, 65 or over, MAGI $95,000: $4,800', () => {
    const senior = line(ok({ magi: 95_000, senior: true }), 'senior');
    expect(senior.phaseOut).toBe(cents(1_200));
    expect(senior.deduction).toBe(cents(4_800));
  });
});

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

describe('standard deduction', () => {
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

  it('adds the extra amount for each person 65 or over', () => {
    expect(ok({ magi: 50_000, senior: true }).standardDeduction).toBe(cents(16_100 + 2_050));
    expect(ok({ magi: 50_000, status: 'hoh', senior: true }).standardDeduction).toBe(
      cents(24_150 + 2_050),
    );
    expect(
      ok({ magi: 50_000, status: 'mfj', senior: true, spouseSenior: true }).standardDeduction,
    ).toBe(cents(32_200 + 2 * 1_650));
    expect(ok({ magi: 50_000, status: 'mfs', senior: true }).standardDeduction).toBe(
      cents(16_100 + 1_650),
    );
    expect(ok({ magi: 50_000, year: '2025', senior: true }).standardDeduction).toBe(
      cents(15_750 + 2_000),
    );
    expect(ok({ magi: 50_000, year: '2027', senior: true }).standardDeduction).toBe(
      cents(16_600 + 2_100),
    );
  });

  it('ignores a spouse unless filing jointly', () => {
    expect(ok({ magi: 50_000, spouseSenior: true }).standardDeduction).toBe(cents(16_100));
  });

  it('uses itemised deductions when they are bigger', () => {
    const r = ok({ magi: 100_000, itemized: 20_000 });
    expect(r.itemizing).toBe(true);
    expect(r.deductionUsed).toBe(cents(20_000));
    expect(r.before.taxable).toBe(cents(80_000));
    const smaller = ok({ magi: 100_000, itemized: 10_000 });
    expect(smaller.itemizing).toBe(false);
    expect(smaller.deductionUsed).toBe(cents(16_100));
  });

  it('takes other adjustments off taxable income, never below zero', () => {
    expect(ok({ magi: 100_000, otherDeductions: 5_000 }).before.taxable).toBe(cents(78_900));
    const r = ok({ magi: 20_000, tips: 5_000, otherDeductions: 10_000 });
    expect(r.before.taxable).toBe(0);
    expect(r.after.taxable).toBe(0);
    expect(r.saved).toBe(0);
  });

  it('keeps the Schedule 1-A deductions when itemising', () => {
    const r = ok({ magi: 100_000, itemized: 30_000, tips: 5_000 });
    expect(r.before.taxable).toBe(cents(70_000));
    expect(r.after.taxable).toBe(cents(65_000));
  });
});

describe('2028', () => {
  it('uses the 2027 figures and says they are an estimate', () => {
    const r = ok({ year: '2028', magi: 65_000, tips: 8_000 });
    expect(r.estimate).toBe(true);
    expect(r.rules.tops).toEqual(yearRules('2027').tops);
    expect(r.rules.standardDeduction).toEqual(yearRules('2027').standardDeduction);
    expect(r.rules.seniorBornBefore).toBe('1964-01-02');
    expect(ok({ year: '2027', magi: 65_000 }).estimate).toBe(false);
  });

  it('has no published entry of its own', () => {
    expect(TAX_YEARS.map((entry) => entry.value.year)).toEqual(['2025', '2026', '2027']);
    expect(DEDUCTIONS.effectiveTo).toBe('2028-12-31');
  });
});

describe('the income phase-outs', () => {
  const tips = (magi: number, status: FilingStatus = 'single') =>
    line(ok({ magi, tips: 20_000, status }), 'tips');

  it('takes $100 for each full $1,000 over $150,000 from tips and overtime', () => {
    expect(tips(150_000).phaseOut).toBe(0);
    expect(tips(150_999).phaseOut).toBe(0);
    expect(tips(151_000).phaseOut).toBe(cents(100));
    expect(tips(151_999).phaseOut).toBe(cents(100));
    expect(tips(152_000).phaseOut).toBe(cents(200));
    expect(tips(160_500).phaseOut).toBe(cents(1_000));
  });

  it('starts at $300,000 for a joint return', () => {
    expect(tips(300_999, 'mfj').phaseOut).toBe(0);
    expect(tips(301_000, 'mfj').phaseOut).toBe(cents(100));
    expect(line(ok({ magi: 350_000, tips: 20_000, status: 'mfj' }), 'tips').deduction).toBe(
      cents(15_000),
    );
  });

  it('starts at $150,000 for head of household', () => {
    expect(tips(151_000, 'hoh').phaseOut).toBe(cents(100));
  });

  it('never goes below zero', () => {
    const r = ok({ magi: 400_000, tips: 10_000, otPremium: 10_000 });
    expect(line(r, 'tips').deduction).toBe(0);
    expect(line(r, 'tips').phaseOut).toBe(cents(10_000));
    expect(line(r, 'overtime').deduction).toBe(0);
    expect(r.total).toBe(0);
    expect(r.phaseOutTotal).toBe(cents(20_000));
  });

  it('rounds car loan interest steps up, from $100,000', () => {
    const car = (magi: number, status: FilingStatus = 'single') =>
      line(ok({ magi, carInterest: 10_000, status }), 'car').phaseOut;
    expect(car(100_000)).toBe(0);
    expect(car(100_000.01)).toBe(cents(200));
    expect(car(100_001)).toBe(cents(200));
    expect(car(101_000)).toBe(cents(200));
    expect(car(101_001)).toBe(cents(400));
    expect(car(200_000, 'mfj')).toBe(0);
    expect(car(200_001, 'mfj')).toBe(cents(200));
    expect(car(150_000)).toBe(cents(10_000));
  });

  it('takes 6% of MAGI over $75,000 from the senior deduction', () => {
    const senior = (magi: number) => line(ok({ magi, senior: true }), 'senior').deduction;
    expect(senior(75_000)).toBe(cents(6_000));
    expect(senior(75_001)).toBe(cents(5_999.94));
    expect(senior(174_999)).toBe(cents(0.06));
    expect(senior(175_000)).toBe(0);
    expect(senior(200_000)).toBe(0);
  });

  it('gives a couple $6,000 each, from $150,000 of MAGI', () => {
    const both = line(
      ok({ magi: 160_000, status: 'mfj', senior: true, spouseSenior: true }),
      'senior',
    );
    expect(both.persons).toBe(2);
    expect(both.deduction).toBe(cents(2 * 5_400));
    const one = line(ok({ magi: 100_000, status: 'mfj', senior: true }), 'senior');
    expect(one.persons).toBe(1);
    expect(one.deduction).toBe(cents(6_000));
  });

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
});

describe('the limits', () => {
  it('caps tips at $25,000 and single overtime at $12,500', () => {
    const r = ok({ magi: 100_000, tips: 40_000, otPremium: 20_000 });
    expect(line(r, 'tips').deduction).toBe(cents(25_000));
    expect(line(r, 'overtime').deduction).toBe(cents(12_500));
  });

  it('allows $25,000 of overtime on a joint return, and still $25,000 of tips', () => {
    const r = ok({ magi: 250_000, status: 'mfj', tips: 40_000, otPremium: 30_000 });
    expect(line(r, 'overtime').limit).toBe(cents(25_000));
    expect(line(r, 'overtime').deduction).toBe(cents(25_000));
    expect(line(r, 'tips').limit).toBe(cents(25_000));
    expect(line(r, 'tips').deduction).toBe(cents(25_000));
  });

  it('caps car loan interest at $10,000', () => {
    expect(line(ok({ magi: 60_000, carInterest: 14_000 }), 'car').deduction).toBe(cents(10_000));
  });
});

describe('overtime from the pay slip', () => {
  const premium = (input: Partial<TipsInput>) => overtimePremium({ ...BASE, ...input });

  it('gives $2,200 for 200 hours at $22 whichever way the slip shows it', () => {
    expect(premium({ otMethod: 'hours', otHours: 200, otRate: 22 })).toBe(cents(2_200));
    expect(premium({ otMethod: 'premium', otPremium: 2_200 })).toBe(cents(2_200));
    // Time and a half: 200 × $33 = $6,600, a third of it.
    expect(premium({ otMethod: 'half', otHalf: 6_600 })).toBe(cents(2_200));
    // Double time: 200 × $44 = $8,800, a quarter of it.
    expect(premium({ otMethod: 'double', otDouble: 8_800 })).toBe(cents(2_200));
    expect(premium({ otMethod: 'w2', otW2: 2_200 })).toBe(cents(2_200));
  });

  it('counts only the half-time premium for double time (Notice 2025-69)', () => {
    expect(premium({ otMethod: 'double', otDouble: 100 * 60 })).toBe(cents(1_500));
    expect(premium({ otMethod: 'hours', otHours: 100, otRate: 30 })).toBe(cents(1_500));
  });

  it('rounds to the cent', () => {
    expect(premium({ otMethod: 'half', otHalf: 100 })).toBe(3_333);
    expect(premium({ otMethod: 'double', otDouble: 0.1 })).toBe(3);
    expect(premium({ otMethod: 'hours', otHours: 1.25, otRate: 17.33 })).toBe(1_083);
  });

  it('reads only the field for the chosen method', () => {
    expect(premium({ otMethod: 'premium', otPremium: '', otHalf: 6_600 })).toBe(0);
    expect(premium({ otMethod: 'hours', otHours: 200, otRate: '' })).toBe(0);
  });
});

describe('who can claim', () => {
  it('blocks tips, overtime and the senior deduction when married filing separately', () => {
    const r = ok({
      status: 'mfs',
      magi: 50_000,
      tips: 5_000,
      otPremium: 1_000,
      senior: true,
      carInterest: 2_000,
    });
    expect(line(r, 'tips')).toMatchObject({ blocked: 'separate', deduction: 0 });
    expect(line(r, 'overtime')).toMatchObject({ blocked: 'separate', deduction: 0 });
    expect(line(r, 'senior')).toMatchObject({ blocked: 'separate', deduction: 0 });
    expect(line(r, 'car')).toMatchObject({ blocked: null, deduction: cents(2_000) });
    expect(r.total).toBe(cents(2_000));
  });

  it('needs a valid Social Security number for tips, overtime and the senior deduction', () => {
    const r = ok({
      magi: 50_000,
      tips: 5_000,
      otPremium: 1_000,
      senior: true,
      carInterest: 2_000,
      validSsn: false,
    });
    expect(line(r, 'tips').blocked).toBe('ssn');
    expect(line(r, 'overtime').blocked).toBe('ssn');
    expect(line(r, 'senior').blocked).toBe('ssn');
    expect(line(r, 'car').blocked).toBeNull();
    expect(r.total).toBe(cents(2_000));
  });

  it('needs a listed occupation and voluntary tips', () => {
    expect(line(ok({ magi: 50_000, tips: 5_000, tippedJob: false }), 'tips').blocked).toBe(
      'occupation',
    );
    expect(line(ok({ magi: 50_000, tips: 5_000, voluntaryTips: false }), 'tips').blocked).toBe(
      'voluntary',
    );
    expect(line(ok({ magi: 50_000, otPremium: 500, tippedJob: false }), 'overtime').blocked).toBe(
      null,
    );
  });

  it('needs overtime required by the Fair Labor Standards Act', () => {
    const r = ok({ magi: 50_000, tips: 5_000, otPremium: 1_000, flsaOvertime: false });
    expect(line(r, 'overtime')).toMatchObject({ blocked: 'flsa', deduction: 0 });
    expect(line(r, 'tips').blocked).toBeNull();
  });

  it('says nothing is blocked when nothing was entered', () => {
    const r = ok({ magi: 50_000, status: 'mfs' });
    expect(line(r, 'tips').blocked).toBeNull();
    expect(line(r, 'senior').blocked).toBeNull();
  });
});

describe('the inputs', () => {
  it('waits for MAGI', () => {
    expect(calculateTips({ ...BASE, tips: 5_000 }).status).toBe('empty');
  });

  it('works out a zero MAGI', () => {
    const r = ok({ magi: 0 });
    expect(r.before.tax).toBe(0);
    expect(r.saved).toBe(0);
  });

  it('rejects tips or overtime bigger than the income they are part of', () => {
    const tips = calculateTips({ ...BASE, magi: 10_000, tips: 12_000 });
    expect(tips.status === 'invalid' && tips.errors.tips).toMatch(/MAGI/);
    const overtime = calculateTips({ ...BASE, magi: 10_000, tips: 8_000, otPremium: 3_000 });
    expect(overtime.status === 'invalid' && overtime.errors.otPremium).toMatch(/MAGI/);
    const hours = calculateTips({
      ...BASE,
      magi: 1_000,
      otMethod: 'hours',
      otHours: 200,
      otRate: 22,
    });
    expect(hours.status === 'invalid' && hours.errors.otHours).toMatch(/MAGI/);
  });

  it('rejects more hours than a year has, and an unlikely hourly rate', () => {
    const hours = calculateTips({
      ...BASE,
      magi: 1e6,
      otMethod: 'hours',
      otHours: 9_000,
      otRate: 20,
    });
    expect(hours.status === 'invalid' && hours.errors.otHours).toMatch(/8,760/);
    const rate = calculateTips({
      ...BASE,
      magi: 1e6,
      otMethod: 'hours',
      otHours: 10,
      otRate: 20_000,
    });
    expect(rate.status === 'invalid' && rate.errors.otRate).toMatch(/\$10,000/);
  });

  it('rejects amounts that are too big', () => {
    const r = calculateTips({ ...BASE, magi: 2e9 });
    expect(r.status === 'invalid' && r.errors.magi).toBeTruthy();
  });

  it('keeps cents exact', () => {
    const r = ok({ magi: 65_000.55, tips: 8_000.1 });
    expect(r.before.taxable).toBe(cents(48_900.55));
    expect(line(r, 'tips').deduction).toBe(cents(8_000.1));
  });
});
