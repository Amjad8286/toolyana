import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import { calculateTips, type TipsInput } from './logic';
import { EXAMPLE, SCHEMA, TIPS_ID } from './state';

const decode = (hash: string) => decodeState(hash, TIPS_ID, SCHEMA, EXAMPLE);

describe('tips and overtime links', () => {
  it('opens on the first worked example', () => {
    const outcome = calculateTips(EXAMPLE);
    expect(outcome.status === 'ok' && outcome.result.saved).toBe(122_400);
    expect(EXAMPLE.year).toBe('2026');
  });

  it('round-trips every input', () => {
    const state: TipsInput = {
      year: '2028',
      status: 'mfj',
      magi: 182_500.75,
      tips: 12_000,
      otMethod: 'double',
      otHours: 120.5,
      otRate: 31.25,
      otPremium: 1_500,
      otHalf: 4_500,
      otDouble: 6_000,
      otW2: 2_750,
      tippedJob: false,
      voluntaryTips: false,
      flsaOvertime: false,
      validSsn: false,
      carInterest: 3_200,
      senior: true,
      spouseSenior: true,
      itemized: 40_000,
      otherDeductions: 1_000,
    };
    const hash = encodeState(TIPS_ID, SCHEMA, state);
    expect(hash).toMatch(/^c=tips&v=1&/);
    expect(decode(`#${hash}`)).toEqual({ state, rejected: [] });
  });

  it('keeps the example for values that are damaged, and says which', () => {
    const decoded = decode('#c=tips&v=1&magi=12abc&status=mfj&year=2031&otMethod=triple');
    expect(decoded?.state).toEqual({ ...EXAMPLE, status: 'mfj' });
    expect(decoded?.rejected).toEqual(['year', 'magi', 'otMethod']);
  });

  it('refuses negative or out-of-range numbers', () => {
    const decoded = decode('#c=tips&v=1&tips=-5&otHours=9000&otRate=20000&magi=1e9');
    expect(decoded?.state).toEqual(EXAMPLE);
    expect(decoded?.rejected).toEqual(['magi', 'tips', 'otHours', 'otRate']);
  });

  it('ignores keys it doesn’t know, and links for other calculators', () => {
    expect(decode('#c=tips&v=1&name=Sam&tips=900')?.state).toEqual({ ...EXAMPLE, tips: 900 });
    expect(decode('#c=gst&v=1&amount=100')).toBeNull();
  });
});
