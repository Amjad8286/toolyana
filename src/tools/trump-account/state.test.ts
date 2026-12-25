import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import type { TrumpInput } from './logic';
import { EXAMPLE, SCHEMA, TRUMP_ID } from './state';

const roundTrip = (state: TrumpInput) =>
  decodeState(`#${encodeState(TRUMP_ID, SCHEMA, state)}`, TRUMP_ID, SCHEMA, EXAMPLE);

describe('the Trump Account link', () => {
  it('carries every input', () => {
    const state: TrumpInput = {
      born: '2015',
      pilot: false,
      firstYear: '2031',
      family: 2_400.5,
      employer: 2_500,
      gift: 250,
      rate: 6.25,
      inflation: '',
    };
    expect(roundTrip(state)).toEqual({ state, rejected: [] });
  });

  it('keeps the example where a value isn’t valid, and says which', () => {
    const decoded = decodeState(
      '#c=trump&v=1&born=2008&firstYear=2046&family=5001&rate=25&employer=1000',
      TRUMP_ID,
      SCHEMA,
      EXAMPLE,
    );
    expect(decoded?.rejected).toEqual(['born', 'firstYear', 'family', 'rate']);
    expect(decoded?.state).toEqual({ ...EXAMPLE, employer: 1_000 });
  });
});
