import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import type { SeniorInput } from './logic';
import { EXAMPLE, SCHEMA, SENIOR_ID } from './state';

const roundTrip = (state: SeniorInput) =>
  decodeState(`#${encodeState(SENIOR_ID, SCHEMA, state)}`, SENIOR_ID, SCHEMA, EXAMPLE);

describe('the senior deduction link', () => {
  it('carries every input', () => {
    const state: SeniorInput = {
      year: '2027',
      status: 'single',
      magi: 95_250.5,
      born: 1963,
      jan1: true,
      ssn: false,
      spouseBorn: '',
      spouseJan1: true,
      spouseSsn: false,
      itemized: 21_000,
      otherDeductions: 500,
    };
    expect(roundTrip(state)).toEqual({ state, rejected: [] });
  });

  it('keeps the example where a value isn’t valid, and says which', () => {
    const decoded = decodeState(
      '#c=senior&v=1&born=1850&spouseBorn=19&magi=-5&status=single',
      SENIOR_ID,
      SCHEMA,
      EXAMPLE,
    );
    expect(decoded?.rejected).toEqual(['magi', 'born', 'spouseBorn']);
    expect(decoded?.state).toEqual({ ...EXAMPLE, status: 'single' });
  });
});
