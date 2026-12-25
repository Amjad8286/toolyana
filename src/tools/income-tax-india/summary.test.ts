import { describe, expect, it } from 'vitest';
import { calculateTax, type TaxInput, type TaxResult } from './logic';
import { BLANK, EXAMPLE } from './state';
import { balanceText, taxText } from './summary';

function result(input: Partial<TaxInput>): TaxResult {
  const outcome = calculateTax({ ...BLANK, ...input });
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('balanceText', () => {
  it('to pay, a refund, or nothing', () => {
    expect(balanceText(2_800)).toBe('₹2,800 still to pay');
    expect(balanceText(-14_700)).toBe('₹14,700 refund due');
    expect(balanceText(0)).toBe('nothing left to pay');
  });
});

describe('taxText', () => {
  it('gives both regimes, which is lower, and what is left to pay', () => {
    expect(taxText(result(EXAMPLE))).toBe(
      [
        'Income tax, tax year 2026-27',
        'New regime: ₹1,05,300 on a total income of ₹14,75,000',
        'Old regime: ₹2,73,000 on a total income of ₹15,00,000',
        'The new regime saves ₹1,67,700.',
        'Already paid: ₹1,02,500',
        'In the new regime: ₹2,800 still to pay',
      ].join('\n'),
    );
  });

  it('leaves out payments when none were entered, and says when both are the same', () => {
    expect(taxText(result({ salary: 300_000 }))).toBe(
      [
        'Income tax, tax year 2026-27',
        'New regime: ₹0 on a total income of ₹2,25,000',
        'Old regime: ₹0 on a total income of ₹2,50,000',
        'Both regimes come to the same tax.',
      ].join('\n'),
    );
  });

  it('follows the regime on show', () => {
    expect(taxText(result({ ...EXAMPLE, show: 'old', paid: 300_000 }))).toContain(
      'In the old regime: ₹27,000 refund due',
    );
  });
});
