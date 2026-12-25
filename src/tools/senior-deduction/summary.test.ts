import { describe, expect, it } from 'vitest';
import { calculateSenior, type SeniorInput, type SeniorResult } from './logic';
import { EXAMPLE } from './state';
import { laterReason, seniorText } from './summary';

function result(input: Partial<SeniorInput> = {}): SeniorResult {
  const outcome = calculateSenior({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error('no result');
  return outcome.result;
}
const later = (input: Partial<SeniorInput>) => laterReason(result(input).people[0]!);

describe('seniorText', () => {
  it('gives the deduction, the saving and everything that comes off income', () => {
    expect(seniorText(result())).toBe(
      [
        'Senior deduction, 2026 (married filing jointly)',
        'Deduction: $12,000 (2 people, $6,000 each)',
        'Estimated federal income tax saved: $1,440',
        'Off your income in all: $47,500',
        '- Standard deduction: $32,200',
        '- Extra standard deduction at 65: $3,300',
        '- Senior deduction: $12,000',
        'An estimate. It lowers your tax; it is not a refund.',
      ].join('\n'),
    );
  });

  it('gives the income cut, itemized deductions and an estimated year', () => {
    const text = seniorText(
      result({ status: 'single', magi: 95_000, year: '2028', itemized: 40_000 }),
    );
    expect(text).toContain('Deduction: $4,800');
    expect(text).toContain('$1,200 lost to the income limit');
    expect(text).toContain('- Itemized deductions: $40,000');
    expect(text).not.toContain('Extra standard deduction');
    expect(text).toContain('2028 brackets are not published yet: estimated from 2027.');
  });

  it('says why there is none, without giving away a year of birth', () => {
    expect(seniorText(result({ status: 'mfs' }))).toContain(
      'Not claimable: married people have to file a joint return.',
    );
    expect(seniorText(result({ status: 'single', ssn: false }))).toContain(
      'Not claimable: it needs your Social Security number on the return.',
    );
    const young = seniorText(result({ status: 'single', born: 1970 }));
    expect(young).toContain('Not claimable: nobody on the return is 65 or over for 2026.');
    expect(young).not.toContain('1970');
  });
});

describe('laterReason', () => {
  it('names the first year someone younger can claim it', () => {
    expect(later({ status: 'single', born: 1962 })).toBe(
      'You turn 65 in 2027, so 2027 is the first year you can claim it.',
    );
    expect(later({ status: 'single', born: 1963, jan1: true })).toBe(
      'Born on January 1, you count as 65 a day early, so 2027 is the first year you can claim it.',
    );
  });

  it('says when the deduction ends before that', () => {
    expect(later({ status: 'single', born: 1964 })).toBe(
      'You turn 65 in 2029. The deduction ends with 2028.',
    );
    const spouse = result({ spouseBorn: 1970 }).people[1]!;
    expect(laterReason(spouse)).toBe('Your spouse turns 65 in 2035. The deduction ends with 2028.');
  });
});
