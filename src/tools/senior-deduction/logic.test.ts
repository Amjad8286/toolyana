import { describe, expect, it } from 'vitest';
import {
  asksJan1,
  calculateSenior,
  counts65,
  firstYear,
  type SeniorInput,
  type SeniorResult,
} from './logic';

const SINGLE: SeniorInput = {
  year: '2026',
  status: 'single',
  magi: 60_000,
  born: 1958,
  jan1: false,
  ssn: true,
  spouseBorn: '',
  spouseJan1: false,
  spouseSsn: true,
  itemized: '',
  otherDeductions: '',
};

const ok = (patch: Partial<SeniorInput>): SeniorResult => {
  const outcome = calculateSenior({ ...SINGLE, ...patch });
  if (outcome.status !== 'ok') throw new Error(`Expected a result, got ${outcome.status}`);
  return outcome.result;
};
const joint = (patch: Partial<SeniorInput>) =>
  ok({ status: 'mfj', magi: 160_000, born: 1958, spouseBorn: 1960, ...patch });
const errors = (patch: Partial<SeniorInput>) => {
  const outcome = calculateSenior({ ...SINGLE, ...patch });
  if (outcome.status !== 'invalid') throw new Error(`Expected errors, got ${outcome.status}`);
  return outcome.errors;
};

describe('who counts as 65 or over', () => {
  it('counts people born before January 2 of the cut-off year (Schedule 1-A, line 42)', () => {
    expect(counts65(1961, false, '1962-01-02')).toBe(true);
    expect(counts65(1962, true, '1962-01-02')).toBe(true);
    expect(counts65(1962, false, '1962-01-02')).toBe(false);
    expect(counts65(1963, true, '1962-01-02')).toBe(false);
  });

  it('names the first tax year a person counts for', () => {
    expect(firstYear(1963, false)).toBe(2028);
    // Born on January 1: 65 the day before, on December 31.
    expect(firstYear(1963, true)).toBe(2027);
    expect(firstYear(1964, true)).toBe(2028);
    expect(firstYear(1964, false)).toBe(2029);
  });

  it('asks about January 1 only where it could change the answer', () => {
    expect([1961, 1962, 1963, 1964, 1965].map((born) => asksJan1(born, '2026'))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(asksJan1(1962, '2028')).toBe(false);
    expect(asksJan1('', '2026')).toBe(false);
  });
});

describe('the deduction', () => {
  it('is $6,000 for a single filer under the threshold', () => {
    const r = ok({});
    expect(r.counted).toBe(1);
    expect(r.line.deduction).toBe(600_000);
    // 60,000 − 18,150 = 41,850 → 4,774; less 6,000 → 4,054.
    expect([r.base.standardDeduction, r.change.before.taxable]).toEqual([1_815_000, 4_185_000]);
    expect([r.change.before.tax, r.change.after.tax, r.change.saved]).toEqual([
      477_400, 405_400, 72_000,
    ]);
  });

  it('shrinks by 6% of MAGI over $75,000: $95,000 leaves $4,800', () => {
    const r = ok({ magi: 95_000 });
    expect(r.line).toMatchObject({ over: 2_000_000, phaseOut: 120_000, deduction: 480_000 });
    // In the 22% bracket before and after: 4,800 × 22%.
    expect(r.change.saved).toBe(105_600);
  });

  it('counts a couple’s two amounts, each cut by 6% of MAGI over $150,000', () => {
    const r = joint({});
    expect(r.counted).toBe(2);
    expect(r.each).toBe(540_000);
    expect(r.line.deduction).toBe(1_080_000);
    expect(r.base.extra65).toBe(330_000);
  });

  it('counts only the person who is 65 or over', () => {
    const r = joint({ spouseBorn: 1970 });
    expect(r.people.map((p) => [p.who, p.senior, p.claims])).toEqual([
      ['you', true, true],
      ['spouse', false, false],
    ]);
    expect(r.line.deduction).toBe(540_000);
    expect(r.base.extra65).toBe(165_000);
  });

  it('is gone at $175,000, or $250,000 on a joint return, and not a dollar before', () => {
    expect(ok({ magi: 175_000 }).line.deduction).toBe(0);
    expect(ok({ magi: 174_999 }).line.deduction).toBe(6);
    expect(joint({ magi: 250_000 }).line.deduction).toBe(0);
    expect(joint({ magi: 249_999 }).line.deduction).toBe(12);
  });

  it('counts a person born on January 1 of the cut-off year for that year', () => {
    expect(ok({ born: 1962, jan1: true }).line.deduction).toBe(600_000);
    const later = ok({ born: 1962 });
    expect(later.line.deduction).toBe(0);
    expect(later.people[0]!.firstYear).toBe(2027);
    // Ticked, then another year typed: the hidden tick changes nothing.
    expect(ok({ born: 1950, jan1: true }).line.deduction).toBe(600_000);
    expect(ok({ born: 1970, jan1: true }).people[0]!.firstYear).toBe(2035);
  });

  it('uses each year’s own cut-off date and brackets', () => {
    expect(ok({ year: '2025', born: 1961 }).counted).toBe(0);
    expect(ok({ year: '2025', born: 1960 }).base.standardDeduction).toBe(1_775_000);
    expect(ok({ year: '2027', born: 1962 }).counted).toBe(1);
    const r = ok({ year: '2028', born: 1963 });
    expect([r.counted, r.estimate]).toEqual([1, true]);
  });

  it('works out nothing for married people who file separately', () => {
    const r = ok({ status: 'mfs' });
    expect([r.blocked, r.line.deduction, r.change.saved]).toEqual(['separate', 0, 0]);
    // The usual extra standard deduction at 65 stays: 16,100 + 1,650.
    expect(r.base.standardDeduction).toBe(1_775_000);
  });

  it('needs a Social Security number for each person counted', () => {
    expect(ok({ ssn: false })).toMatchObject({ blocked: 'ssn', counted: 0 });
    const one = joint({ spouseSsn: false });
    expect([one.blocked, one.counted, one.line.deduction]).toEqual([null, 1, 540_000]);
    // Both still get the usual extra at 65.
    expect(one.base.extra65).toBe(330_000);
  });

  it('comes on top of itemized deductions too', () => {
    const r = ok({ itemized: 30_000, otherDeductions: 1_000 });
    expect([r.base.itemizing, r.change.before.taxable]).toEqual([true, 2_900_000]);
    expect(r.line.deduction).toBe(600_000);
    expect(r.change.after.taxable).toBe(2_300_000);
  });

  it('saves no tax when there is no taxable income', () => {
    const r = ok({ magi: 18_000 });
    expect([r.line.deduction, r.change.saved]).toEqual([600_000, 0]);
  });
});

describe('the deduction at other incomes', () => {
  it('runs from the threshold to where it ends, with the visitor’s own income in place', () => {
    const r = ok({ magi: 95_000 });
    expect(r.byIncome.map((row) => [row.magi, row.deduction, row.own])).toEqual([
      [7_500_000, 600_000, false],
      [9_500_000, 480_000, true],
      [10_000_000, 450_000, false],
      [12_500_000, 300_000, false],
      [15_000_000, 150_000, false],
      [17_500_000, 0, false],
    ]);
    expect(r.byIncome[1]!.saved).toBe(r.change.saved);
  });

  it('uses the joint amounts for a couple, and marks a step that is their own income', () => {
    const r = joint({ magi: 200_000 });
    expect(r.byIncome.map((row) => [row.magi / 100, row.deduction / 100, row.own])).toEqual([
      [150_000, 12_000, false],
      [175_000, 9_000, false],
      [200_000, 6_000, true],
      [225_000, 3_000, false],
      [250_000, 0, false],
    ]);
  });

  it('is empty when nobody can claim it', () => {
    expect(ok({ born: 1970 }).byIncome).toEqual([]);
    expect(ok({ status: 'mfs' }).byIncome).toEqual([]);
  });
});

describe('what is typed', () => {
  it('waits for an income and a year of birth', () => {
    expect(calculateSenior({ ...SINGLE, magi: '' }).status).toBe('empty');
    expect(calculateSenior({ ...SINGLE, born: '' }).status).toBe('empty');
    // Still being typed.
    expect(calculateSenior({ ...SINGLE, born: 195 }).status).toBe('empty');
    // A couple can start with either.
    expect(joint({ born: '' }).counted).toBe(1);
  });

  it('says what is wrong with a year of birth or an amount', () => {
    expect(errors({ born: 1899 }).born).toBe('Enter a year from 1900 to 2028.');
    expect(errors({ born: 2029 }).born).toBe('Enter a year from 1900 to 2028.');
    expect(errors({ status: 'mfj', spouseBorn: 1_850 }).spouseBorn).toMatch(/1900/);
    expect(errors({ magi: 2e9 }).magi).toBe('Enter an amount from $0 to $1,000,000,000.');
    // The spouse's year isn't asked for, so it can't be wrong.
    expect(ok({ spouseBorn: 1_850 }).counted).toBe(1);
  });
});
