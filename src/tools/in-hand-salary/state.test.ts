import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import type { SalaryInput } from './logic';
import { EXAMPLE, SALARY_ID, SCHEMA } from './state';

const decode = (hash: string) => decodeState(hash, SALARY_ID, SCHEMA, EXAMPLE);

describe('salary links', () => {
  it('round-trips every input', () => {
    const state: SalaryInput = {
      ...EXAMPLE,
      mode: 'slip',
      ctc: 1_850_000.5,
      slipBasic: 61_000,
      slipHra: 30_500,
      slipOther: 12_345.67,
      regime: 'old',
      state: 'other',
      women: true,
      ptCustom: 1_800,
      basicPercent: 42.5,
      hraPercent: 40,
      variable: 150_000,
      countVariable: false,
      employerPfInCtc: false,
      gratuityInCtc: false,
      pfBasis: 'full',
      vpf: 1_500,
      npsPercent: 10,
      govEmployer: true,
      otherDeductions: 250,
      age: '60to79',
      wageRule: false,
      rent: 28_000,
      bigCity: false,
      investments: 90_000,
      healthSelf: 25_000,
      healthParents: 40_000,
      parentsSenior: true,
      ownNps: 50_000,
      homeLoan: 1_80_000,
    };
    const hash = encodeState(SALARY_ID, SCHEMA, state);
    expect(hash).toMatch(/^c=salary&v=1&/);
    expect(decode(`#${hash}`)).toEqual({ state, rejected: [] });
  });

  it('keeps the example for values that are damaged, and says which', () => {
    const decoded = decode('#c=salary&v=1&ctc=12abc&regime=old&state=atlantis&age=99');
    expect(decoded?.state).toEqual({ ...EXAMPLE, regime: 'old' });
    expect(decoded?.rejected).toEqual(['ctc', 'state', 'age']);
  });

  it('refuses amounts out of range or negative', () => {
    const decoded = decode('#c=salary&v=1&ctc=-5&basicPercent=150&rent=1e9');
    expect(decoded?.state).toEqual(EXAMPLE);
    expect(decoded?.rejected).toEqual(['ctc', 'basicPercent', 'rent']);
  });

  it('ignores keys it doesn’t know, and links for other calculators', () => {
    expect(decode('#c=salary&v=1&name=Asha&ctc=900000')?.state).toEqual({
      ...EXAMPLE,
      ctc: 900_000,
    });
    expect(decode('#c=gst&v=1&amount=100')).toBeNull();
    expect(decode('#faq')).toBeNull();
  });
});
