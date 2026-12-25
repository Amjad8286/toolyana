import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import type { CarLoanInput } from './logic';
import { CAR_ID, EXAMPLE, SCHEMA } from './state';

const roundTrip = (state: CarLoanInput) =>
  decodeState(`#${encodeState(CAR_ID, SCHEMA, state)}`, CAR_ID, SCHEMA, EXAMPLE);

describe('the car loan link', () => {
  it('carries every input', () => {
    const state: CarLoanInput = {
      ...EXAMPLE,
      year: '2027',
      status: 'mfj',
      magi: 205_000,
      amount: 52_350.5,
      rate: 6.875,
      term: 84,
      firstMonth: '11',
      firstYear: '2025',
      excluded: 3_000,
      usAssembly: false,
      itemized: 34_000,
    };
    expect(roundTrip(state)).toEqual({ state, rejected: [] });
    const statement: CarLoanInput = {
      ...EXAMPLE,
      method: 'statement',
      interest: 812.4,
      amount: '',
    };
    expect(roundTrip(statement)).toEqual({ state: statement, rejected: [] });
  });

  it('keeps the example where a value isn’t valid, and says which', () => {
    const decoded = decodeState(
      '#c=car&v=1&magi=lots&rate=99&term=12.5&firstMonth=13&status=mfj',
      CAR_ID,
      SCHEMA,
      EXAMPLE,
    );
    expect(decoded?.rejected).toEqual(['magi', 'rate', 'term', 'firstMonth']);
    expect(decoded?.state).toEqual({ ...EXAMPLE, status: 'mfj' });
  });
});
