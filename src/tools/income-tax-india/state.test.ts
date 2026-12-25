import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import type { TaxInput } from './logic';
import { EXAMPLE, SCHEMA, TAX_ID } from './state';

const decode = (hash: string) => decodeState(hash, TAX_ID, SCHEMA, EXAMPLE);

describe('income tax links', () => {
  it('round-trips every input', () => {
    const state: TaxInput = {
      year: '2026-27',
      age: '60to79',
      salary: 1_850_000,
      other: 90_000,
      paid: 210_000,
      show: 'old',
      rent: 360_000,
      propertyTax: 12_000,
      rentLoan: 150_000,
      work: 'business',
      receiptsBank: 4_000_000,
      receiptsCash: 100_000,
      profit: 55_000,
      listedShort: 20_000,
      listedLong: 180_000,
      otherLong: 75_000,
      employerNps: 60_000,
      exemptPay: 120_000,
      professionalTax: 2_500,
      investments: 150_000,
      healthSelf: 25_000,
      healthParents: 40_000,
      parentsSenior: true,
      ownNps: 50_000,
      homeLoan: 180_000,
      interest: 9_000,
      otherOff: 5_000,
    };
    const hash = encodeState(TAX_ID, SCHEMA, state);
    expect(hash).toMatch(/^c=tax&v=1&/);
    expect(hash.length).toBeLessThan(1_000);
    expect(decode(`#${hash}`)).toEqual({ state, rejected: [] });
  });

  it('keeps the example for values that are damaged, and says which', () => {
    const decoded = decode('#c=tax&v=1&salary=12abc&show=old&work=farm&year=1999-00&other=-5');
    expect(decoded?.state).toEqual({ ...EXAMPLE, show: 'old' });
    expect(decoded?.rejected).toEqual(['year', 'salary', 'other', 'work']);
  });

  it('takes whole rupees only, and ignores keys it doesn’t know', () => {
    expect(decode('#c=tax&v=1&salary=100.5')?.rejected).toEqual(['salary']);
    expect(decode('#c=tax&v=1&name=Asha&salary=900000')?.state).toEqual({
      ...EXAMPLE,
      salary: 900_000,
    });
    expect(decode('#c=salary&v=1&ctc=100')).toBeNull();
  });
});
