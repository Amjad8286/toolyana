import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/calculator/hash-state';
import { calculateRoof } from './logic';
import { EXAMPLE, ROOF_ID, SCHEMA, shareable } from './state';

const hashOf = (state: typeof EXAMPLE) => encodeState(ROOF_ID, SCHEMA, shareable(state));

describe('the example', () => {
  it('is the second worked example: a 30 × 40 ft gable at 6 in 12 with a 1 ft overhang', () => {
    const outcome = calculateRoof(EXAMPLE);
    if (outcome.status !== 'ok') throw new Error('expected a result');
    const roof = outcome.result.roof!;
    expect(outcome.result.pitch).toBe(6);
    expect(Math.round((roof.rafter / 0.3048) * 100) / 100).toBe(17.89);
    expect(Math.round(roof.squares! * 10) / 10).toBe(16.5);
  });
});

describe('Copy link', () => {
  it('carries plain numbers in each field’s unit, never the text as typed', () => {
    const hash = hashOf({ ...EXAMPLE, known: 'riseRun', rise: `7' 6"`, run: '15 ft' });
    const params = new URLSearchParams(hash);
    expect(params.get('c')).toBe(ROOF_ID);
    expect(params.get('rise')).toBe('90');
    expect(params.get('run')).toBe('180');
    expect(params.get('pitch')).toBe('6');
    for (const value of params.values()) expect(value).toMatch(/^[a-zA-Z]*$|^\d+(\.\d+)?$|^$/);
  });

  it('drops anything that isn’t a number', () => {
    const hash = hashOf({ ...EXAMPLE, width: 'my house on Elm Street' });
    expect(hash).not.toMatch(/house|Elm/i);
    expect(new URLSearchParams(hash).get('width')).toBe('');
  });

  it('round-trips: the link opens with the same answer', () => {
    const state = {
      ...EXAMPLE,
      known: 'angle' as const,
      angle: '30°',
      units: 'metric' as const,
      shape: 'single' as const,
      width: '9 m 50 cm',
      length: '12',
      overhang: '45',
      waste: 12.5,
    };
    const decoded = decodeState(hashOf(state), ROOF_ID, SCHEMA, EXAMPLE)!;
    expect(decoded.rejected).toEqual([]);
    expect(decoded.state).toMatchObject({ angle: '30', width: '9.5', overhang: '45', waste: 12.5 });
    const before = calculateRoof(state);
    const after = calculateRoof(decoded.state);
    if (before.status !== 'ok' || after.status !== 'ok') throw new Error('expected results');
    expect(after.result.pitch).toBeCloseTo(before.result.pitch, 10);
    expect(after.result.roof!.area).toBeCloseTo(before.result.roof!.area!, 8);
  });

  it('keeps the example’s value for anything damaged, and says which', () => {
    const hash = `c=${ROOF_ID}&v=1&known=sideways&pitch=6x&units=imperial&waste=150&width=1e3&length=40`;
    const decoded = decodeState(hash, ROOF_ID, SCHEMA, EXAMPLE)!;
    expect(decoded.rejected).toEqual(['known', 'pitch', 'width', 'waste']);
    expect(decoded.state.known).toBe(EXAMPLE.known);
    expect(decoded.state.length).toBe('40');
  });

  it('ignores other calculators’ links and keys it doesn’t know', () => {
    expect(decodeState('c=gst&v=1&pitch=9', ROOF_ID, SCHEMA, EXAMPLE)).toBeNull();
    const decoded = decodeState(`c=${ROOF_ID}&v=1&colour=red&pitch=9`, ROOF_ID, SCHEMA, EXAMPLE)!;
    expect(decoded.state).toEqual({ ...EXAMPLE, pitch: '9' });
  });
});
