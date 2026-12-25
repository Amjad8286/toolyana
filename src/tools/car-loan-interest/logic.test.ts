import { describe, expect, it } from 'vitest';
import {
  calculateCarLoan,
  interestByYear,
  loanSchedule,
  type CarLoanInput,
  type CarLoanResult,
} from './logic';
import { EXAMPLE } from './state';

const cents = (dollars: number) => Math.round(dollars * 100);

function ok(input: Partial<CarLoanInput>): CarLoanResult {
  const outcome = calculateCarLoan({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error(`no result: ${JSON.stringify(outcome)}`);
  return outcome.result;
}

function errors(input: Partial<CarLoanInput>) {
  const outcome = calculateCarLoan({ ...EXAMPLE, ...input });
  return outcome.status === 'invalid' ? outcome.errors : outcome.status;
}

/** Interest from a lender's statement, as the IRS examples give it. */
const statement = (interest: number, input: Partial<CarLoanInput> = {}) =>
  ok({ method: 'statement', interest, ...input });

const total = (values: number[]) => values.reduce((sum, n) => sum + n, 0);

describe('the loan month by month', () => {
  // Payments, totals and yearly interest from a separate calculation in decimal arithmetic.
  it('pays off $40,000 at 7% in 72 months', () => {
    const { payment, rows } = loanSchedule(cents(40_000), 7_000, 72);
    expect(payment).toBe(cents(681.96));
    expect(rows).toHaveLength(72);
    expect(total(rows.map((r) => r.interest))).toBe(cents(9_101.12));
    expect(total(rows.map((r) => r.principal))).toBe(cents(40_000));
    expect(rows.at(-1)!.balance).toBe(0);
  });

  it('clears the last few cents with the last payment', () => {
    const { payment, rows } = loanSchedule(cents(36_000), 6_500, 60);
    expect(payment).toBe(cents(704.38));
    const last = rows.at(-1)!;
    expect(last.interest + last.principal).toBe(cents(704.5));
    expect(total(rows.map((r) => r.interest))).toBe(cents(6_262.92));
  });

  it('works at 0% and for a single payment', () => {
    const free = loanSchedule(cents(30_000), 0, 60);
    expect(free.payment).toBe(cents(500));
    expect(total(free.rows.map((r) => r.interest))).toBe(0);
    expect(free.rows).toHaveLength(60);
    const one = loanSchedule(cents(5_000), 9_990, 1);
    expect(one.rows).toEqual([{ interest: cents(41.63), principal: cents(5_000), balance: 0 }]);
  });

  it('never runs past the end of a tiny loan', () => {
    const { rows } = loanSchedule(100, 0, 120);
    expect(rows).toHaveLength(100);
    expect(rows.at(-1)!.balance).toBe(0);
  });

  it('counts interest in the calendar year it is paid', () => {
    const { rows } = loanSchedule(cents(40_000), 7_000, 72);
    expect(Object.fromEntries(interestByYear(rows, 2, 2026))).toEqual({
      2026: cents(2_420.17),
      2027: cents(2_256.54),
      2028: cents(1_828.08),
      2029: cents(1_368.63),
      2030: cents(875.99),
      2031: cents(347.75),
      2032: cents(3.96),
    });
  });
});

describe('the example', () => {
  const r = ok({});

  it('deducts 2026’s interest and saves 22% of it', () => {
    expect(r.chosen.year).toBe('2026');
    expect(r.chosen.interest).toBe(cents(2_420.17));
    expect(r.chosen.line.deduction).toBe(cents(2_420.17));
    expect(r.chosen.change.before.taxable).toBe(cents(73_900));
    expect(r.chosen.change.after.taxable).toBe(cents(71_479.83));
    expect(r.chosen.change.saved).toBe(cents(532.44));
  });

  it('counts the payments in each year', () => {
    expect(r.years.map((y) => y.payments)).toEqual([11, 12, 12]);
    const short = ok({ term: 5, firstMonth: '11', firstYear: '2026' });
    expect(short.years.map((y) => [y.year, y.payments])).toEqual([
      ['2026', 2],
      ['2027', 3],
    ]);
    expect(statement(1_000).chosen.payments).toBeNull();
  });

  it('adds up the years to 2028, and names the interest after it', () => {
    expect(r.years.map((y) => [y.year, y.interest, y.change.saved])).toEqual([
      ['2026', cents(2_420.17), cents(532.44)],
      ['2027', cents(2_256.54), cents(496.44)],
      ['2028', cents(1_828.08), cents(402.18)],
    ]);
    expect(r.years.map((y) => y.estimate)).toEqual([false, false, true]);
    expect(r.total).toEqual({
      interest: cents(6_504.79),
      deduction: cents(6_504.79),
      saved: cents(1_431.06),
    });
    expect(r.loan).toMatchObject({
      payment: cents(681.96),
      totalInterest: cents(9_101.12),
      after2028: cents(2_596.33),
      last: { month: 1, year: 2032 },
    });
  });
});

describe('the part of a loan that doesn’t count (T.D. 10054, § 1.163-16(d)(6))', () => {
  it('counts 90% of the interest when $36,000 of $40,000 counts (Example 5)', () => {
    const r = statement(2_000, { amount: 40_000, excluded: 4_000 });
    expect(r.chosen.line.amount).toBe(cents(1_800));
    expect(r.chosen.interest).toBe(cents(2_000));
  });

  it('counts $40,000 of $42,000 after a $4,000 down payment on $6,000 of old debt (Example 4)', () => {
    expect(statement(2_100, { amount: 42_000, excluded: 2_000 }).chosen.line.amount).toBe(
      cents(2_000),
    );
  });

  it('counts a refinanced loan up to the old balance: $30,000 of $38,000 (Example 3)', () => {
    expect(statement(1_900, { amount: 38_000, excluded: 8_000 }).chosen.line.amount).toBe(
      cents(1_500),
    );
  });

  it('splits every year of a loan the same way', () => {
    const r = ok({ excluded: 4_000 });
    expect(r.chosen.interest).toBe(cents(2_420.17));
    expect(r.years.map((y) => y.line.amount)).toEqual([
      cents(2_178.15),
      cents(2_030.89),
      cents(1_645.27),
    ]);
  });

  it('asks for the amount financed, rather than ignoring the part', () => {
    expect(errors({ method: 'statement', interest: 2_000, amount: '', excluded: 4_000 })).toEqual({
      amount: 'Enter the amount financed, so we can split the interest.',
    });
    // Nothing to split: the amount isn't needed.
    expect(statement(2_000, { amount: '', excluded: '' }).chosen.line.amount).toBe(cents(2_000));
    expect(statement(2_000, { amount: '', excluded: 0 }).chosen.line.amount).toBe(cents(2_000));
  });

  it('can’t be more than the loan', () => {
    expect(errors({ excluded: 40_001 })).toEqual({
      excluded: 'This can’t be more than the amount financed.',
    });
    expect(ok({ excluded: 40_000 }).chosen.line.deduction).toBe(0);
  });
});

describe('the limit and the phase-out (§ 1.163-16(h)(3))', () => {
  it('cuts $7,000 to $2,000 at $124,200 of MAGI (Example 2)', () => {
    const { line } = statement(7_000, { status: 'single', magi: 124_200 }).chosen;
    expect([line.steps, line.phaseOut, line.deduction]).toEqual([25, cents(5_000), cents(2_000)]);
  });

  it('allows one $10,000 on a joint return with two loans (Example 1)', () => {
    const { line } = statement(11_000, { status: 'mfj', magi: 150_000 }).chosen;
    expect(line.deduction).toBe(cents(10_000));
  });

  it('lets a separate filer claim, from $100,000', () => {
    expect(statement(3_000, { status: 'mfs', magi: 100_000 }).chosen.line.deduction).toBe(
      cents(3_000),
    );
    expect(statement(3_000, { status: 'mfs', magi: 100_001 }).chosen.line.deduction).toBe(
      cents(2_800),
    );
  });

  it('caps the part that counts, not the whole interest', () => {
    // 90% of $11,000 is $9,900: under the limit, though the interest is over it.
    const r = statement(11_000, { amount: 100_000, excluded: 10_000 });
    expect(r.chosen.line.deduction).toBe(cents(9_900));
  });
});

describe('years without interest', () => {
  it('gives $0 for a year before the first payment, and says when it starts', () => {
    const r = ok({ year: '2025' });
    expect(r.chosen).toMatchObject({ year: '2025', interest: 0 });
    expect(r.chosen.change.saved).toBe(0);
    expect(r.quiet).toBe('before');
    // The years that do have interest are still listed.
    expect(r.years.map((y) => y.year)).toEqual(['2026', '2027', '2028']);
  });

  it('gives $0 for a year after the last payment', () => {
    const r = ok({ year: '2028', term: 12, firstMonth: '1', firstYear: '2026' });
    expect(r.years.map((y) => y.year)).toEqual(['2026']);
    expect(r.quiet).toBe('after');
    expect(ok({}).quiet).toBeNull();
  });

  it('counts no year at all for a 0% loan', () => {
    const r = ok({ rate: 0 });
    expect(r.quiet).toBe('free');
    expect(r.total).toEqual({ interest: 0, deduction: 0, saved: 0 });
  });
});

describe('what stops a claim', () => {
  it.each([
    ['after2024', 'date'],
    ['newVehicle', 'used'],
    ['usAssembly', 'assembly'],
    ['personalUse', 'business'],
  ] as const)('needs %s', (check, reason) => {
    const r = ok({ [check]: false });
    expect(r.blocked).toBe(reason);
    expect(r.chosen.interest).toBe(cents(2_420.17));
    expect(r.chosen.line).toMatchObject({ phaseOut: 0, deduction: 0 });
    expect(r.total).toMatchObject({ deduction: 0, saved: 0 });
  });

  it('names one reason when several apply', () => {
    expect(ok({ after2024: false, newVehicle: false }).blocked).toBe('date');
    expect(ok({}).blocked).toBeNull();
  });
});

describe('the inputs', () => {
  it('waits for income and for the loan', () => {
    for (const blank of ['magi', 'amount', 'rate', 'term'] as const) {
      expect(errors({ [blank]: '' }), blank).toBe('empty');
    }
    expect(errors({ method: 'statement', interest: '' })).toBe('empty');
  });

  it('doesn’t need the loan when the statement gives the interest', () => {
    const r = statement(1_500, { amount: '', rate: '', term: '' });
    expect(r.loan).toBeNull();
    expect(r.years).toEqual([r.chosen]);
  });

  it('rejects what a car loan can’t be', () => {
    expect(errors({ rate: 41 })).toEqual({ rate: 'Enter a rate from 0% to 40%.' });
    expect(errors({ term: 0 })).toEqual({ term: 'Enter 1 to 120 whole months.' });
    expect(errors({ term: 121 })).toEqual({ term: 'Enter 1 to 120 whole months.' });
    expect(errors({ term: 60.5 })).toEqual({ term: 'Enter 1 to 120 whole months.' });
    expect(errors({ amount: 0 })).toEqual({ amount: 'Enter the amount you borrowed.' });
    expect(errors({ magi: 2e9 })).toMatchObject({ magi: expect.stringContaining('$0 to') });
  });

  it('uses itemized and other deductions for the taxable income', () => {
    const r = ok({ itemized: 20_000, otherDeductions: 5_000 });
    expect(r.chosen.change.before.taxable).toBe(cents(65_000));
    expect(r.chosen.base.itemizing).toBe(true);
  });
});
