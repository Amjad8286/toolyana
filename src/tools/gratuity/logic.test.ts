import { describe, expect, it } from 'vitest';
import { calculateGratuity, MAX_AMOUNT, type GratuityInput, type GratuityResult } from './logic';
import { EXAMPLE } from './state';

// Expected figures come from an independent calculation written from the Code, not from this code.

const outcome = (input: Partial<GratuityInput> = {}) => calculateGratuity({ ...EXAMPLE, ...input });

function result(input: Partial<GratuityInput> = {}): GratuityResult {
  const o = outcome(input);
  if (o.status !== 'ok') throw new Error(JSON.stringify(o));
  return o.result;
}

const errors = (input: Partial<GratuityInput>) => {
  const o = outcome(input);
  return o.status === 'invalid' ? o.errors : {};
};

/** What the law requires after some service, rupees and paise. */
const due = (years: number, months: number, input: Partial<GratuityInput> = {}) =>
  result({ years, months, ...input }).due / 100;

describe('15 ÷ 26 of the last monthly wage for each year (section 53)', () => {
  it('₹50,000 for 7 years and 8 months counts as 8 years: ₹2,30,769', () => {
    const r = result();
    expect(r.due).toBe(23_076_923);
    expect(r.perYear).toBe(2_884_615);
    expect(r).toMatchObject({ countedMonths: 96, reason: null, cut: 0, paid: 23_076_923 });
  });

  it('a part year counts only when it is over six months', () => {
    expect(due(5, 0)).toBe(144_230.77);
    expect(due(5, 6)).toBe(144_230.77);
    expect(due(5, 7)).toBe(173_076.92);
  });

  it('needs five years when leaving a permanent job', () => {
    expect(result({ years: 4, months: 11 })).toMatchObject({ due: 0, reason: 'under5' });
    expect(result({ years: 5, months: 0 }).reason).toBeNull();
  });

  it('needs no minimum after a disablement, and still counts whole years', () => {
    const disabled = { ending: 'disablement' } as const;
    expect(due(4, 11, disabled)).toBe(144_230.77);
    expect(due(0, 7, disabled)).toBe(28_846.15);
    expect(result({ years: 0, months: 6, ...disabled })).toMatchObject({
      due: 0,
      reason: 'sixMonths',
    });
  });

  it('counts the wage as at least half of all pay', () => {
    expect(result({ basic: 30_000, total: 80_000 })).toMatchObject({
      wage: { basic: 3_000_000, used: 4_000_000, raised: true },
      due: 18_461_538,
    });
    expect(result({ basic: 30_000, total: 50_000 })).toMatchObject({
      wage: { used: 3_000_000, raised: false },
      due: 13_846_154,
    });
    expect(result({ total: '' }).wage.raised).toBe(false);
  });

  it('the law requires at most ₹20 lakh', () => {
    expect(result({ basic: 200_000, years: 20, months: 0 })).toMatchObject({
      formula: 230_769_231,
      due: 200_000_000,
      cut: 30_769_231,
    });
  });
});

describe('fixed-term work (rule 33)', () => {
  const fixed = { job: 'fixed' } as const;

  it('needs one year, then counts like any other job', () => {
    expect(result({ years: 0, months: 11, ...fixed })).toMatchObject({
      due: 0,
      reason: 'fixedUnder1',
    });
    expect(due(1, 0, fixed)).toBe(28_846.15);
    expect(due(2, 4, fixed)).toBe(57_692.31);
    expect(due(2, 7, fixed)).toBe(86_538.46);
  });

  it('gives the pro rata reading beside it when that comes to more', () => {
    const other = (years: number, months: number) =>
      result({ years, months, ...fixed }).alternative;
    expect(other(2, 4)).toEqual({ kind: 'prorata', amount: 6_730_769 });
    expect(other(1, 6)).toEqual({ kind: 'prorata', amount: 4_326_923 });
    expect(other(0, 11)).toBeNull(); // rule 33 is plain: one year
    expect(other(1, 0)).toBeNull();
    expect(other(2, 7)).toBeNull(); // rounding up gives more
    // A disability needs no year, so a few months can still count pro rata.
    expect(result({ years: 0, months: 5, ending: 'disablement', ...fixed }).alternative).toEqual({
      kind: 'prorata',
      amount: 1_201_923,
    });
  });
});

describe('after a death', () => {
  const death = { ending: 'death' } as const;

  it('is paid by the month, with no minimum', () => {
    expect(due(0, 8, death)).toBe(19_230.77);
    expect(due(10, 3, death)).toBe(295_673.08);
    expect(due(0, 1, death)).toBe(2_403.85);
    expect(due(0, 8, { ...death, job: 'fixed' })).toBe(19_230.77);
    expect(due(25, 3, { ...death, basic: 200_000 })).toBe(2_000_000);
  });

  it('gives the rounded-up reading beside it when that comes to more', () => {
    expect(result({ years: 0, months: 8, ...death }).alternative).toEqual({
      kind: 'rounded',
      amount: 2_884_615,
    });
    expect(result({ years: 10, months: 3, ...death }).alternative).toBeNull();
    // Both over ₹20 lakh: nothing more to claim.
    expect(result({ years: 25, months: 8, basic: 200_000, ...death }).alternative).toBeNull();
  });
});

describe('an employer the law doesn’t cover', () => {
  const small = { covered: false } as const;

  it('owes nothing by law', () => {
    expect(result(small)).toMatchObject({ due: 0, reason: 'notCovered', paid: 0 });
    expect(result({ ...small, ending: 'death' }).due).toBe(0);
  });

  it('what it pays is tax-free up to half a month’s pay for each full year', () => {
    expect(result({ ...small, offered: 500_000 })).toMatchObject({
      paid: 50_000_000,
      tax: { rule: 'other', free: 17_500_000, taxable: 32_500_000 },
    });
    expect(result({ ...small, offered: 100_000 }).tax).toMatchObject({ taxable: 0 });
  });

  it('and up to ₹20 lakh, less what was tax-free before', () => {
    expect(result({ ...small, offered: 500_000, earlier: 1_900_000 }).tax).toMatchObject({
      free: 10_000_000,
      taxable: 40_000_000,
    });
    expect(result({ ...small, offered: 500_000, earlier: 2_500_000 }).tax.free).toBe(0);
    expect(
      result({ ...small, basic: 300_000, years: 30, months: 0, offered: 4_000_000 }).tax.free,
    ).toBe(200_000_000);
  });
});

describe('what the employer pays', () => {
  it('the law’s amount is tax-free, and anything above it is taxed', () => {
    expect(result().tax).toMatchObject({ rule: 'law', free: 23_076_923, taxable: 0 });
    expect(result({ offered: 300_000 })).toMatchObject({
      paid: 30_000_000,
      shortfall: 0,
      tax: { free: 23_076_923, taxable: 6_923_077 },
    });
    expect(result({ basic: 200_000, years: 20, months: 0, offered: 2_307_692 }).tax).toMatchObject({
      free: 200_000_000,
      taxable: 30_769_200,
    });
  });

  it('says when it is less than the law requires', () => {
    expect(result({ offered: 200_000 })).toMatchObject({
      paid: 20_000_000,
      shortfall: 3_076_923,
      tax: { taxable: 0 },
    });
    // The amount to the rupee is not a shortfall.
    expect(result({ offered: 230_769 }).shortfall).toBe(0);
  });

  it('paid without being due, it falls under the rule for other gratuity', () => {
    expect(result({ years: 3, months: 0, offered: 100_000 })).toMatchObject({
      reason: 'under5',
      due: 0,
      paid: 10_000_000,
      shortfall: 0,
      tax: { rule: 'other', free: 7_500_000, taxable: 2_500_000 },
    });
  });

  it('the Act takes earlier gratuity off the limit only under the rule for other gratuity', () => {
    const r = result({ basic: 200_000, years: 20, months: 0, earlier: 500_000 });
    expect(r.tax).toMatchObject({ rule: 'law', free: 200_000_000, taxable: 0 });
    expect(r.tax.ifCounted).toBe(50_000_000);
    expect(result({ earlier: 500_000 }).tax.ifCounted).toBe(0); // still under ₹20 lakh together
    expect(result().tax.ifCounted).toBe(0);
  });
});

describe('the table by years of service', () => {
  it('has your own service in its place', () => {
    const rows = result().rows;
    expect(rows.map((r) => r.years)).toEqual([5, 8, 10, 15, 20, 25, 30, 35]);
    expect(rows.filter((r) => r.own).map((r) => [r.years, r.amount])).toEqual([[8, 23_076_923]]);
    expect(rows[2]).toEqual({ years: 10, amount: 28_846_154, capped: false, own: false });
  });

  it('marks the years where the ₹20 lakh limit applies', () => {
    const rows = result({ basic: 200_000, years: 20, months: 0 }).rows;
    expect(rows.find((r) => r.years === 15)).toMatchObject({ amount: 173_076_923, capped: false });
    expect(rows.find((r) => r.years === 20)).toMatchObject({
      amount: 200_000_000,
      capped: true,
      own: true,
    });
  });

  it('is shorter for a fixed term, and absent where the law gives nothing', () => {
    expect(result({ job: 'fixed', years: 2, months: 0 }).rows.map((r) => r.years)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(result({ covered: false }).rows).toEqual([]);
    expect(result({ years: 3, months: 0 }).rows.some((r) => r.own)).toBe(false);
    expect(result({ ending: 'death' }).rows).toEqual([]);
  });
});

describe('what can’t be worked out', () => {
  it('nothing entered yet', () => {
    expect(outcome({ basic: '' }).status).toBe('empty');
    expect(outcome({ years: '', months: '' }).status).toBe('empty');
    expect(outcome({ years: 6, months: '' }).status).toBe('ok');
    expect(outcome({ years: '', months: 8, ending: 'death' }).status).toBe('ok');
  });

  it('values that can’t be right', () => {
    expect(errors({ basic: 0 }).basic).toBeTruthy();
    expect(errors({ basic: MAX_AMOUNT + 1 }).basic).toMatch(/up to/);
    expect(errors({ total: 40_000 }).total).toMatch(/at least the basic pay/);
    expect(errors({ months: 12 }).months).toMatch(/0 to 11/);
    expect(errors({ years: 7.5 }).years).toMatch(/whole years/);
    expect(errors({ years: 61 }).years).toMatch(/60/);
    expect(errors({ years: 0, months: 0 }).years).toBeTruthy();
    expect(errors({ offered: -1 }).offered).toBeTruthy();
  });

  it('ignores all pay for an employer the law doesn’t cover, as it isn’t asked there', () => {
    expect(result({ covered: false, total: 40_000, offered: 100_000 })).toMatchObject({
      wage: { used: 5_000_000, raised: false },
    });
    expect(result({ covered: false, total: 400_000 }).wage.raised).toBe(false);
  });
});

describe('the fifth year', () => {
  it('mentions the 240-day rule only from 4 years and about 8 months', () => {
    const fifth = (years: number, months: number, input = {}) =>
      result({ years, months, ...input }).nearFive;
    expect(fifth(4, 7)).toBe(false);
    expect(fifth(4, 8)).toBe(true);
    expect(fifth(5, 0)).toBe(false);
    expect(fifth(4, 8, { ending: 'disablement' })).toBe(false);
    expect(fifth(4, 8, { job: 'fixed' })).toBe(false);
  });

  it('gives what the service would come to if it did count', () => {
    const would = (years: number, months: number, input = {}) =>
      result({ years, months, ...input }).ifEligible;
    expect(would(4, 8)).toBe(14_423_077);
    // A working journalist needs three years, not five.
    expect(would(3, 2)).toBe(8_653_846);
    expect(result({ years: 3, months: 2 }).journalist).toBe(true);
    expect(result({ years: 2, months: 11 }).journalist).toBe(false);
    expect(result({ years: 5, months: 0 }).journalist).toBe(false);
    expect(would(4, 8, { basic: 1_000_000 })).toBe(200_000_000);
    expect(would(5, 0)).toBe(0);
    expect(would(4, 8, { covered: false })).toBe(0);
  });
});
