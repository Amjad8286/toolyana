import { describe, expect, it } from 'vitest';
import { yearRules, type FilingStatus } from '@/lib/us-tax/rates';
import {
  calculateTips,
  overtimePremium,
  type DeductionKey,
  type TipsInput,
  type TipsResult,
} from './logic';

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

describe('standard deduction', () => {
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
