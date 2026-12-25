import { describe, expect, it } from 'vitest';
import { calculateTrump, type TrumpInput, type TrumpResult } from './logic';
import { EXAMPLE } from './state';
import { compactDollars, taxedParts, trumpText } from './summary';

function result(input: Partial<TrumpInput> = {}): TrumpResult {
  const outcome = calculateTrump({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error('no result');
  return outcome.result;
}

describe('trumpText', () => {
  it('gives the balance, the other returns, what was paid in and the tax', () => {
    expect(trumpText(result())).toBe(
      [
        'Trump Account projection',
        'On December 31, 2043: $39,960 (about $26,262 in today’s money)',
        'Return: 7% a year. At 4%: $30,310. At 10%: $53,249.',
        'Paid in over 17 years: $21,400',
        '- Family and friends: $20,400',
        '- Government: $1,000',
        'Growth: $18,560',
        'Taxed as income when it comes out: $19,560',
        'Left alone to 30: $96,298. To 60: $733,048.',
        'A projection, not a promise. The value can go down as well as up.',
      ].join('\n'),
    );
  });

  it('leaves out what isn’t there, and never gives a year of birth', () => {
    const text = trumpText(
      result({ born: '2011', firstYear: '2028', family: '', employer: 2_000, gift: 250 }),
    );
    expect(text).toContain('Paid in over 1 year: $2,250');
    expect(text).toContain('- Employer: $2,000');
    expect(text).toContain('- Gift: $250');
    expect(text).not.toContain('Family');
    expect(text).not.toContain('Government');
    expect(text).not.toContain('2011');
  });
});

describe('taxedParts', () => {
  it('names only the parts that are there', () => {
    expect(taxedParts(result())).toBe('the growth and the government’s $1,000');
    expect(taxedParts(result({ employer: 500, gift: 100 }))).toBe(
      'the growth, the government’s $1,000, employer money and the gift',
    );
    expect(taxedParts(result({ pilot: false }))).toBe('the growth');
    expect(taxedParts(result({ pilot: false, rate: 0 }))).toBe('');
  });
});

describe('compactDollars', () => {
  it('writes millions short, so a table of them fits a phone', () => {
    expect([99_999_949, 100_000_000, 320_770_330, 1_234_567_890_000].map(compactDollars)).toEqual([
      '$999,999',
      '$1.00M',
      '$3.21M',
      '$12,345.68M',
    ]);
  });
});
