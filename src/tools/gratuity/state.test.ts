import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import type { GratuityInput } from './logic';
import { EXAMPLE, GRATUITY_ID, SCHEMA } from './state';

const decode = (hash: string) => decodeState(hash, GRATUITY_ID, SCHEMA, EXAMPLE);

describe('gratuity links', () => {
  it('round-trips every input', () => {
    const state: GratuityInput = {
      basic: 45_250.5,
      total: 98_000,
      years: 12,
      months: 7,
      job: 'fixed',
      ending: 'disablement',
      covered: false,
      offered: 300_000,
      earlier: 150_000,
    };
    const hash = encodeState(GRATUITY_ID, SCHEMA, state);
    expect(hash).toMatch(/^c=gratuity&v=1&/);
    expect(decode(`#${hash}`)).toEqual({ state, rejected: [] });
  });

  it('keeps the example for values that are damaged, and says which', () => {
    const decoded = decode('#c=gratuity&v=1&basic=1e99&years=7.5&months=12&job=temp&ending=death');
    expect(decoded?.state).toEqual({ ...EXAMPLE, ending: 'death' });
    expect(decoded?.rejected).toEqual(['basic', 'years', 'months', 'job']);
  });

  it('ignores keys it doesn’t know, and other calculators’ links', () => {
    expect(decode('#c=gratuity&v=1&name=Asha&years=9')?.state).toEqual({ ...EXAMPLE, years: 9 });
    expect(decode('#c=salary&v=1&ctc=100')).toBeNull();
  });
});
