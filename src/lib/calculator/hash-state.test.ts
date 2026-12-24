import { describe, expect, it } from 'vitest';
import {
  boolCodec,
  decodeState,
  encodeState,
  enumCodec,
  listCodec,
  numberCodec,
  recordCodec,
  type Schema,
} from './hash-state';

interface Line {
  amount: number | '';
  rate: number | '';
}
interface State {
  mode: 'add' | 'remove';
  amount: number | '';
  itemised: boolean;
  lines: Line[];
}

const line = recordCodec<Line>(
  { amount: numberCodec({ max: 1e12 }), rate: numberCodec({ max: 100, decimals: 3 }) },
  ['amount', 'rate'],
);
const schema: Schema<State> = {
  mode: enumCodec(['add', 'remove'] as const),
  amount: numberCodec({ max: 1e12 }),
  itemised: boolCodec,
  lines: listCodec(line, { max: 3 }),
};
const fallback: State = { mode: 'add', amount: 10_000, itemised: false, lines: [] };

describe('hash state', () => {
  it('survives a full round trip', () => {
    const state: State = {
      mode: 'remove',
      amount: 999.5,
      itemised: true,
      lines: [
        { amount: 2500, rate: 18 },
        { amount: '', rate: 0.25 },
      ],
    };
    const hash = encodeState('gst', schema, state);
    expect(hash.startsWith('c=gst&v=1&')).toBe(true);
    expect(decodeState(`#${hash}`, 'gst', schema, fallback)).toEqual({ state, rejected: [] });
  });

  it('ignores a hash meant for another calculator, another version or nothing at all', () => {
    expect(decodeState('#c=salary&v=1&amount=5', 'gst', schema, fallback)).toBeNull();
    expect(decodeState('#c=gst&v=2&amount=5', 'gst', schema, fallback)).toBeNull();
    expect(decodeState('', 'gst', schema, fallback)).toBeNull();
    expect(decodeState('#section-faq', 'gst', schema, fallback)).toBeNull();
  });

  it('keeps the good values of a damaged hash and falls back for the rest', () => {
    const result = decodeState(
      '#c=gst&v=1&mode=sideways&amount=12abc&itemised=1&lines=100_18*x_5',
      'gst',
      schema,
      fallback,
    );
    expect(result?.state).toEqual({ mode: 'add', amount: 10_000, itemised: true, lines: [] });
    expect(result?.rejected).toEqual(['mode', 'amount', 'lines']);
  });

  it('rejects values out of range, with too many decimals or written oddly', () => {
    for (const amount of ['-5', '1e5', 'Infinity', 'NaN', '1.234', '1000000000001', '0x10', ' 5']) {
      const result = decodeState(
        `#c=gst&v=1&amount=${encodeURIComponent(amount)}`,
        'gst',
        schema,
        fallback,
      );
      expect(result?.rejected, amount).toEqual(['amount']);
      expect(result?.state.amount, amount).toBe(10_000);
    }
  });

  it('rejects lists that are too long and ignores keys it does not know', () => {
    const result = decodeState(
      '#c=gst&v=1&lines=1_5*2_5*3_5*4_5&note=hello&mode=remove',
      'gst',
      schema,
      fallback,
    );
    expect(result?.rejected).toEqual(['lines']);
    expect(result?.state.mode).toBe('remove');
    expect(result?.state).not.toHaveProperty('note');
  });

  it('refuses a hash far longer than any real link', () => {
    expect(
      decodeState(`#c=gst&v=1&amount=1${'0'.repeat(5000)}`, 'gst', schema, fallback),
    ).toBeNull();
  });

  it('writes empty numbers as empty and reads them back', () => {
    const hash = encodeState('gst', schema, { ...fallback, amount: '' });
    expect(decodeState(hash, 'gst', schema, fallback)?.state.amount).toBe('');
  });
});
