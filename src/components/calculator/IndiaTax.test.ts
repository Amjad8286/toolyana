import { describe, expect, it } from 'vitest';
import { incomeTax } from '@/lib/india-tax/logic';
import { TAX_YEARS, type TaxRules } from '@/lib/india-tax/rates';
import { incomeTaxSteps } from './IndiaTax';

/** The steps as text, for ₹12,10,000: just over the rebate's line, so relief limits the tax. */
const steps = (rules: TaxRules, income = 1_210_000) =>
  incomeTaxSteps(incomeTax(income, 'new', 'under60', rules)).map((s) => `${s.label}: ${s.working}`);

describe('the working quotes the rates of the year it is for', () => {
  const now = TAX_YEARS[0]!.value;

  it('today', () => {
    expect(steps(now)).toContainEqual(expect.stringContaining('income over ₹12 lakh'));
    expect(steps(now)).toContainEqual(expect.stringContaining('cess: 4% of ₹10,000'));
  });

  it('after a Budget that moves the rebate and the cess', () => {
    const changed: TaxRules = {
      ...now,
      cessPercent: 5,
      newRegime: { ...now.newRegime, rebate: { ...now.newRegime.rebate, incomeUpTo: 1_250_000 } },
    };
    const text = steps(changed, 1_260_000);
    expect(text).toContainEqual(expect.stringContaining('income over ₹12.5 lakh'));
    expect(text).toContainEqual(expect.stringContaining('cess: 5% of ₹10,000'));
  });
});
