import { describe, expect, it, vi } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import { calculatePay, type PayInput } from './logic';
import { EXAMPLE, PAY_ID, SCHEMA } from './state';

// These are about the calculator without official figures. official.test.ts has the others.
vi.mock('./rates', async (original) => ({
  ...(await original<typeof import('./rates')>()),
  OFFICIAL: null,
}));

const decode = (hash: string) => decodeState(hash, PAY_ID, SCHEMA, EXAMPLE);

describe('8th Pay Commission links', () => {
  it('opens on the first worked example', () => {
    const outcome = calculatePay(EXAMPLE, '2026-12-25');
    expect(outcome.status === 'ok' && outcome.result.mode === 'employee').toBe(true);
    if (outcome.status === 'ok' && outcome.result.mode === 'employee') {
      expect(outcome.result.newBasic).toBe(90_978);
      expect(outcome.result.arrears).toBe(405_684);
    }
  });

  it('round-trips every input', () => {
    const state: PayInput = {
      mode: 'pensioner',
      level: '13A',
      cell: 0,
      basic: 141_250,
      city: 'Y',
      ta: 'none',
      scheme: 'gpf',
      otherDeductions: 1_250.5,
      pension: 38_900,
      factor: 3.833,
      from: '2026-04',
      to: '2028-02',
      includeHra: true,
      daAssumption: 66.5,
      newDa: 4,
      hraAfter: 'keep',
    };
    const hash = encodeState(PAY_ID, SCHEMA, state);
    expect(hash).toMatch(/^c=pay8&v=1&/);
    expect(decode(`#${hash}`)).toEqual({ state, rejected: [] });
  });

  it('keeps the example for values that are damaged, and says which', () => {
    const decoded = decode('#c=pay8&v=1&level=19&city=Y&factor=9&from=2025-12&to=2027-13');
    expect(decoded?.state).toEqual({ ...EXAMPLE, city: 'Y' });
    expect(decoded?.rejected).toEqual(['level', 'factor', 'from', 'to']);
  });

  it('refuses negative or out-of-range numbers', () => {
    const decoded = decode('#c=pay8&v=1&cell=-1&basic=300000&pension=1e5&newDa=101');
    expect(decoded?.state).toEqual(EXAMPLE);
    expect(decoded?.rejected).toEqual(['cell', 'basic', 'pension', 'newDa']);
  });

  it('ignores keys it doesn’t know, and links for other calculators', () => {
    expect(decode('#c=pay8&v=1&name=Ravi&factor=1.83')?.state).toEqual({
      ...EXAMPLE,
      factor: 1.83,
    });
    expect(decode('#c=salary&v=1&ctc=100')).toBeNull();
  });
});
