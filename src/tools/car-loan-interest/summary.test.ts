import { describe, expect, it } from 'vitest';
import { calculateCarLoan, type CarLoanInput, type CarLoanResult } from './logic';
import { EXAMPLE } from './state';
import { carText, monthYear, quietReason } from './summary';

function result(input: Partial<CarLoanInput> = {}): CarLoanResult {
  const outcome = calculateCarLoan({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error('no result');
  return outcome.result;
}

describe('carText', () => {
  it('gives the saving, the deduction, the payment and each year', () => {
    expect(carText(result())).toBe(
      [
        'Car loan interest deduction, 2026 (single)',
        'Estimated federal income tax saved: $532.44',
        'Interest paid: $2,420.17',
        'Deduction: $2,420.17',
        'Monthly payment: $681.96 for 72 months',
        '2026: $2,420.17 interest, $2,420.17 deducted, $532.44 saved',
        '2027: $2,256.54 interest, $2,256.54 deducted, $496.44 saved',
        '2028: $1,828.08 interest, $1,828.08 deducted, $402.18 saved',
        'Saved in all, 2025 to 2028: $1,431.06',
        'An estimate. It lowers your tax; it is not a refund.',
      ].join('\n'),
    );
  });

  it('gives a statement’s figures, the split and the phase-out', () => {
    const text = carText(
      result({
        method: 'statement',
        interest: 7_000,
        amount: 40_000,
        excluded: 4_000,
        magi: 124_200,
      }),
    );
    expect(text).toContain('Part of the loan that counts: $36,000 of $40,000');
    expect(text).toContain('Deduction: $1,300 ($5,000 lost to the income phase-out)');
    expect(text).not.toContain('Monthly payment');
  });

  it('says why nothing can be claimed, and when figures are an estimate', () => {
    const text = carText(result({ newVehicle: false, year: '2028' }));
    expect(text).toContain(
      'Not claimable: the vehicle has to be new, with you as its first owner.',
    );
    expect(text).toContain('2028 figures are not published yet: estimated from 2027.');
    expect(text).not.toContain('Saved in all');
  });
});

describe('quietReason', () => {
  it('explains a year without interest', () => {
    expect(quietReason(result())).toBeNull();
    expect(quietReason(result({ year: '2025' }))).toBe(
      'Your first payment is in February 2026, so there is no interest to deduct for 2025.',
    );
    expect(quietReason(result({ year: '2028', term: 12 }))).toBe(
      'Your last payment is in January 2027, so there is no interest to deduct for 2028.',
    );
    expect(quietReason(result({ rate: 0 }))).toBe('A 0% loan has no interest to deduct.');
  });

  it('names months in English', () => {
    expect(monthYear({ month: 12, year: 2031 })).toBe('December 2031');
  });
});
