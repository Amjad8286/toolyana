import { describe, expect, it } from 'vitest';
import { calculateTips, type TipsInput, type TipsResult } from './logic';
import { EXAMPLE } from './state';
import { tipsText } from './summary';

function result(input: Partial<TipsInput> = {}): TipsResult {
  const outcome = calculateTips({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('tipsText', () => {
  it('gives the saving, each deduction and the tax before and after', () => {
    expect(tipsText(result())).toBe(
      [
        'No tax on tips and overtime, 2026 (single)',
        'Estimated federal income tax saved: $1,224',
        'Total deduction: $10,200',
        'Tips: $8,000 of the $25,000 limit',
        'Overtime premium: $2,200 of the $12,500 limit',
        'Taxable income: $48,900 before, $38,700 after',
        'Federal income tax: $5,620 before, $4,396 after',
        'Social Security and Medicare tax still apply. This lowers your tax; it is not a refund.',
      ].join('\n'),
    );
  });

  it('shows the phase-out, the other deductions and what can’t be claimed', () => {
    const text = tipsText(
      result({
        magi: 200_000,
        tips: 10_000,
        otMethod: 'premium',
        otPremium: 2_000,
        flsaOvertime: false,
        carInterest: 4_000,
        senior: true,
      }),
    );
    expect(text).toContain(
      'Tips: $5,000 of the $25,000 limit ($5,000 lost to the income phase-out)',
    );
    expect(text).toContain('Overtime premium: not claimable (overtime not required by the FLSA)');
    expect(text).toContain(
      'Car loan interest: $0 of the $10,000 limit ($4,000 lost to the income phase-out)',
    );
    expect(text).toContain('Age 65 or over: $0 ($6,000 lost to the income phase-out)');
  });

  it('marks 2028 as an estimate', () => {
    expect(tipsText(result({ year: '2028' }))).toContain(
      '2028 figures are not published yet: estimated from 2027.',
    );
  });
});
