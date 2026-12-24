import { describe, expect, it } from 'vitest';
import { calculateGst, type GstInput, type GstResult } from './logic';
import { invoiceText, taxNames } from './summary';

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

function result(input: Partial<GstInput>): GstResult {
  const outcome = calculateGst({ ...base, ...input });
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('invoiceText', () => {
  it('lists the taxable value, each tax and the total, to the paisa', () => {
    expect(invoiceText(result({}), { territory: false })).toBe(
      [
        'GST: added to the price, within the state',
        'Taxable value: ₹10,000.00',
        'CGST at 9%: ₹900.00',
        'SGST at 9%: ₹900.00',
        'Total GST: ₹1,800.00',
        'Total: ₹11,800.00',
      ].join('\n'),
    );
  });

  it('shows the price entered and the round-off when tax is removed', () => {
    expect(invoiceText(result({ mode: 'remove', amount: 999, rate: 5 }), { territory: true })).toBe(
      [
        'GST: taken out of the price, within the state',
        'Price including GST: ₹999.00',
        'Taxable value: ₹951.43',
        'CGST at 2.5%: ₹23.79',
        'UTGST at 2.5%: ₹23.79',
        'Total GST: ₹47.58',
        'Round-off: −₹0.01',
        'Total: ₹999.00',
      ].join('\n'),
    );
  });

  it('shows quantity, discount and IGST', () => {
    const text = invoiceText(result({ amount: 250, quantity: 4, discount: 10, supply: 'inter' }), {
      territory: false,
    });
    expect(text).toContain('Price: 4 × ₹250.00 = ₹1,000.00');
    expect(text).toContain('Discount (10%): −₹100.00');
    expect(text).toContain('IGST at 18%: ₹162.00');
    expect(text).not.toContain('CGST');
  });

  it('lists each line and the totals by rate for an itemised invoice', () => {
    const text = invoiceText(
      result({
        itemised: true,
        lines: [
          { amount: 1_000, rate: 5, quantity: 1 },
          { amount: 250, rate: 18, quantity: 2 },
        ],
      }),
      { territory: false },
    );
    expect(text.split('\n')).toEqual([
      'GST: added to the price, within the state',
      'Line 1: 1 × ₹1,000.00 at 5%, taxable ₹1,000.00, GST ₹50.00',
      'Line 2: 2 × ₹250.00 at 18%, taxable ₹500.00, GST ₹90.00',
      'At 5%: taxable ₹1,000.00, GST ₹50.00',
      'At 18%: taxable ₹500.00, GST ₹90.00',
      'Taxable value: ₹1,500.00',
      'CGST: ₹70.00',
      'SGST: ₹70.00',
      'Total GST: ₹140.00',
      'Total: ₹1,640.00',
    ]);
  });
});

describe('taxNames', () => {
  it('names the state half SGST, or UTGST in a union territory', () => {
    expect(taxNames('intra', false)).toEqual(['CGST', 'SGST']);
    expect(taxNames('intra', true)).toEqual(['CGST', 'UTGST']);
    expect(taxNames('inter', true)).toEqual(['IGST']);
  });
});
