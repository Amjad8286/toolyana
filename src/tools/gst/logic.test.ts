import { describe, expect, it } from 'vitest';
import { calculateGst, type GstInput, type GstOutcome, type GstResult } from './logic';

const base: GstInput = {
  mode: 'add',
  supply: 'intra',
  amount: 10_000,
  rate: 18,
  quantity: 1,
  discount: '',
  discountKind: 'percent',
  itemised: false,
  lines: [],
};

function ok(outcome: GstOutcome): GstResult {
  if (outcome.status !== 'ok') throw new Error(`expected a result, got ${outcome.status}`);
  return outcome.result;
}

// Amounts come back in paise.
describe('worked examples', () => {
  it('adds 18% to ₹10,000 within a state', () => {
    const { totals } = ok(calculateGst(base));
    expect(totals).toMatchObject({
      taxable: 1_000_000,
      cgst: 90_000,
      sgst: 90_000,
      igst: 0,
      tax: 180_000,
      total: 1_180_000,
      roundOff: 0,
    });
  });

  it('removes 5% from ₹999 within a state, with the leftover paisa as round-off', () => {
    const { totals } = ok(calculateGst({ ...base, mode: 'remove', amount: 999, rate: 5 }));
    expect(totals).toMatchObject({
      taxable: 95_143,
      cgst: 2_379,
      sgst: 2_379,
      tax: 4_758,
      roundOff: -1,
      total: 99_900,
    });
  });
});

describe('supply type', () => {
  it('charges IGST at the full rate between states', () => {
    const { totals } = ok(calculateGst({ ...base, supply: 'inter' }));
    expect(totals).toMatchObject({ cgst: 0, sgst: 0, igst: 180_000, total: 1_180_000 });
  });

  it('rounds CGST and SGST separately, so they are always equal', () => {
    // 5 paise at 18%: each half (0.45 paise) rounds to 0, though 18% of it is 0.9 paise.
    const within = ok(calculateGst({ ...base, amount: 0.05 })).totals;
    expect(within).toMatchObject({ cgst: 0, sgst: 0, tax: 0, total: 5 });
    const between = ok(calculateGst({ ...base, amount: 0.05, supply: 'inter' })).totals;
    expect(between).toMatchObject({ igst: 1, tax: 1, total: 6 });
  });

  it('keeps CGST and SGST equal when removing tax, and shows the difference as round-off', () => {
    // ₹100 including 18%: taxable 84.75, each half 7.63 (7.6275 rounded), one paisa over.
    const { totals } = ok(calculateGst({ ...base, mode: 'remove', amount: 100 }));
    expect(totals).toMatchObject({ taxable: 8_475, cgst: 763, sgst: 763, roundOff: -1 });
    expect(totals.taxable + totals.tax + totals.roundOff).toBe(10_000);
  });

  it('removes IGST between states', () => {
    const { totals } = ok(
      calculateGst({ ...base, mode: 'remove', amount: 1_180, supply: 'inter' }),
    );
    expect(totals).toMatchObject({ taxable: 100_000, igst: 18_000, roundOff: 0 });
  });
});

describe('rates', () => {
  it('handles 0%', () => {
    const { totals } = ok(calculateGst({ ...base, rate: 0 }));
    expect(totals).toMatchObject({ taxable: 1_000_000, tax: 0, total: 1_000_000 });
  });

  it('handles fractional rates (0.25%, 1.5%, 3%)', () => {
    expect(ok(calculateGst({ ...base, rate: 0.25 })).totals).toMatchObject({
      cgst: 1_250,
      sgst: 1_250,
      total: 1_002_500,
    });
    expect(ok(calculateGst({ ...base, rate: 1.5 })).totals.tax).toBe(15_000);
    expect(ok(calculateGst({ ...base, rate: 3 })).totals.tax).toBe(30_000);
  });

  it('gives the retail-price value at 40% when tax is removed from the printed price', () => {
    // ₹140 printed, 40%: value 100, CGST 20 and SGST 20, as rule 31D works it out.
    const { totals } = ok(calculateGst({ ...base, mode: 'remove', amount: 140, rate: 40 }));
    expect(totals).toMatchObject({ taxable: 10_000, cgst: 2_000, sgst: 2_000, roundOff: 0 });
  });
});

describe('quantity and discount', () => {
  it('multiplies by the quantity before tax', () => {
    const { totals } = ok(calculateGst({ ...base, amount: 250, quantity: 4 }));
    expect(totals).toMatchObject({ gross: 100_000, taxable: 100_000, total: 118_000 });
  });

  it('accepts a part quantity, such as 2.5 kg', () => {
    const { totals } = ok(calculateGst({ ...base, amount: 120, quantity: 2.5, rate: 5 }));
    expect(totals).toMatchObject({ taxable: 30_000, tax: 1_500, total: 31_500 });
  });

  it('takes a percentage discount off before tax', () => {
    const { totals } = ok(calculateGst({ ...base, amount: 1_000, discount: 10 }));
    expect(totals).toMatchObject({
      gross: 100_000,
      discount: 10_000,
      taxable: 90_000,
      tax: 16_200,
    });
  });

  it('takes a rupee discount off before tax', () => {
    const { totals } = ok(
      calculateGst({ ...base, amount: 1_000, discount: 150, discountKind: 'amount' }),
    );
    expect(totals).toMatchObject({
      discount: 15_000,
      taxable: 85_000,
      tax: 15_300,
      total: 100_300,
    });
  });

  it('ignores the discount when removing tax from a price that includes it', () => {
    const { totals } = ok(calculateGst({ ...base, mode: 'remove', amount: 1_180, discount: 10 }));
    expect(totals).toMatchObject({ discount: 0, taxable: 100_000 });
  });

  it('says what to fix when a discount is bigger than the price', () => {
    const outcome = calculateGst({
      ...base,
      amount: 1_000,
      discount: 1_000.01,
      discountKind: 'amount',
    });
    expect(outcome.status).toBe('invalid');
    if (outcome.status === 'invalid') expect(outcome.errors.discount).toMatch(/₹1,000/);
    expect(calculateGst({ ...base, discount: 100.5 }).status).toBe('invalid');
    expect(calculateGst({ ...base, discount: 100 }).status).toBe('ok');
  });
});

describe('empty and invalid input', () => {
  it('waits for an amount instead of showing ₹0', () => {
    expect(calculateGst({ ...base, amount: '' })).toEqual({ status: 'empty' });
  });

  it('works out a zero amount as zero, never -0', () => {
    const { totals } = ok(calculateGst({ ...base, mode: 'remove', amount: 0 }));
    for (const value of Object.values(totals)) expect(Object.is(value, -0)).toBe(false);
    expect(totals.total).toBe(0);
  });

  it('asks for a rate between 0 and 100', () => {
    for (const rate of ['', -1, 100.001, 250] as const) {
      const outcome = calculateGst({ ...base, rate });
      expect(outcome.status, String(rate)).toBe('invalid');
      if (outcome.status === 'invalid') expect(outcome.errors.rate).toBeTruthy();
    }
    expect(calculateGst({ ...base, rate: 100 }).status).toBe('ok');
  });

  it('asks for a quantity above 0 and up to 10 lakh', () => {
    for (const quantity of ['', 0, 1_000_001] as const) {
      const outcome = calculateGst({ ...base, quantity });
      expect(outcome.status, String(quantity)).toBe('invalid');
      if (outcome.status === 'invalid') expect(outcome.errors.quantity).toBeTruthy();
    }
    expect(calculateGst({ ...base, amount: 1, quantity: 1_000_000 }).status).toBe('ok');
  });

  it('caps the price at ₹1,00,000 crore', () => {
    expect(calculateGst({ ...base, amount: 1e12 }).status).toBe('ok');
    const over = calculateGst({ ...base, amount: 1e12 + 1 });
    expect(over.status).toBe('invalid');
    if (over.status === 'invalid') expect(over.errors.amount).toBeTruthy();
    expect(calculateGst({ ...base, amount: 5e11, quantity: 3 }).status).toBe('invalid');
  });

  it('handles the smallest amount, one paisa', () => {
    expect(ok(calculateGst({ ...base, amount: 0.01 })).totals).toMatchObject({ tax: 0, total: 1 });
  });
});

describe('itemised invoices', () => {
  const itemised: GstInput = {
    ...base,
    itemised: true,
    lines: [
      { amount: 1_000, rate: 5, quantity: 1 },
      { amount: 2_000, rate: 18, quantity: 1 },
      { amount: 250, rate: 18, quantity: 2 },
    ],
  };

  it('rounds each line, then totals them by rate', () => {
    const result = ok(calculateGst(itemised));
    expect(result.lines.map((l) => [l.taxable, l.cgst, l.sgst])).toEqual([
      [100_000, 2_500, 2_500],
      [200_000, 18_000, 18_000],
      [50_000, 4_500, 4_500],
    ]);
    expect(result.byRate).toEqual([
      {
        rate: 5,
        taxable: 100_000,
        cgst: 2_500,
        sgst: 2_500,
        igst: 0,
        tax: 5_000,
        total: 105_000,
        roundOff: 0,
      },
      {
        rate: 18,
        taxable: 250_000,
        cgst: 22_500,
        sgst: 22_500,
        igst: 0,
        tax: 45_000,
        total: 295_000,
        roundOff: 0,
      },
    ]);
    expect(result.totals).toMatchObject({ taxable: 350_000, tax: 50_000, total: 400_000 });
  });

  it('adds up each line’s round-off when removing tax', () => {
    const result = ok(
      calculateGst({
        ...itemised,
        mode: 'remove',
        lines: [
          { amount: 999, rate: 5, quantity: 1 },
          { amount: 100, rate: 18, quantity: 1 },
        ],
      }),
    );
    expect(result.lines.map((l) => l.roundOff)).toEqual([-1, -1]);
    expect(result.totals.roundOff).toBe(-2);
    expect(result.totals.total).toBe(109_900);
  });

  it('skips empty lines, and waits when every line is empty', () => {
    const lines = [...itemised.lines, { amount: '' as const, rate: 18, quantity: 1 }];
    expect(ok(calculateGst({ ...itemised, lines })).lines).toHaveLength(3);
    expect(
      calculateGst({ ...itemised, lines: [{ amount: '', rate: 5, quantity: 1 }] }).status,
    ).toBe('empty');
  });

  it('says which line needs fixing', () => {
    const outcome = calculateGst({
      ...itemised,
      lines: [
        { amount: 100, rate: 5, quantity: 1 },
        { amount: 100, rate: '', quantity: 0 },
      ],
    });
    expect(outcome.status).toBe('invalid');
    if (outcome.status === 'invalid') {
      expect(outcome.errors.lines?.[1]?.rate).toBeTruthy();
      expect(outcome.errors.lines?.[1]?.quantity).toBeTruthy();
      expect(outcome.errors.lines?.[0]).toBeUndefined();
    }
  });
});
