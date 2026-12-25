import { describe, expect, it, vi } from 'vitest';
import { calculatePay, type PayInput, type PayResult } from './logic';
import { EXAMPLE } from './state';
import { monthName, payText } from './summary';

// These are about the calculator without official figures. official.test.ts has the others.
vi.mock('./rates', async (original) => ({
  ...(await original<typeof import('./rates')>()),
  OFFICIAL: null,
}));

function result(input: Partial<PayInput> = {}): PayResult {
  const outcome = calculatePay({ ...EXAMPLE, ...input }, '2026-12-25');
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('payText', () => {
  it('gives the new basic, pay now and projected, and the arrears', () => {
    expect(payText(result())).toBe(
      [
        '8th Pay Commission projection (nothing has been announced)',
        'Fitment factor: 2.57 (7th CPC)',
        'New basic pay: ₹90,978 a month (now ₹35,400, Level 6)',
        'Gross pay: ₹74,190 now, ₹1,16,413 projected (₹42,223 more a month)',
        'In hand before income tax: ₹68,419 now, ₹1,07,315 projected',
        'Arrears, January 2026 to December 2026: ₹4,05,684 (basic and DA)',
        'After the revision: DA 0%, HRA 24%.',
      ].join('\n'),
    );
  });

  it('says when HRA is in the arrears and when months use the DA assumption', () => {
    const text = payText(result({ includeHra: true, to: '2027-03' }));
    expect(text).toContain('Arrears, January 2026 to March 2027: ');
    expect(text).toContain('(basic, DA and HRA)');
    expect(text).toContain('DA from January 2027 assumed at 63%.');
  });

  it('describes a pensioner’s projection', () => {
    expect(payText(result({ mode: 'pensioner', pension: 20_000 }))).toBe(
      [
        '8th Pay Commission projection for a pensioner (nothing has been announced)',
        'Fitment factor: 2.57 (7th CPC)',
        'New basic pension: ₹51,400 a month (now ₹20,000)',
        'Pension with dearness relief: ₹32,600 now, ₹51,400 projected (₹18,800 more a month)',
        'Arrears, January 2026 to December 2026: ₹2,29,200',
      ].join('\n'),
    );
  });

  it('names a factor of your own', () => {
    expect(payText(result({ factor: 2.1 }))).toContain('Fitment factor: 2.1 (your own)');
  });
});

describe('monthName', () => {
  it('writes a month out', () => {
    expect(monthName('2026-01')).toBe('January 2026');
    expect(monthName('2027-12', 'short')).toBe('Dec 2027');
  });
});
