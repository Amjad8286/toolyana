import { describe, expect, it } from 'vitest';
import { calculateSalary, type SalaryInput, type SalaryResult } from './logic';
import { EXAMPLE } from './state';
import { salaryText } from './summary';

function result(input: Partial<SalaryInput> = {}): SalaryResult {
  const outcome = calculateSalary({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('salaryText', () => {
  it('gives the in-hand pay, what comes off it and the other regime', () => {
    expect(salaryText(result())).toBe(
      [
        'In-hand salary, tax year 2026-27 (new regime)',
        'CTC: ₹12,00,000 a year',
        'In-hand: ₹91,388 a month, ₹10,96,654 a year',
        'Gross pay: ₹11,35,154 a year',
        'Your PF: ₹36,000 a year',
        'Professional tax: ₹2,500 a year',
        'Income tax: ₹0 a year',
        'Old regime: ₹1,31,550 tax a year, ₹80,425 a month in hand',
        'The new regime saves ₹1,31,550 a year.',
      ].join('\n'),
    );
  });

  it('adds the lines that apply: variable pay, voluntary PF, ESI, other deductions', () => {
    const text = salaryText(
      result({ ctc: 240_000, variable: 20_000, vpf: 500, otherDeductions: 100 }),
    );
    expect(text).toContain('Variable pay: ₹20,000 a year, counted');
    expect(text).toContain('Voluntary PF: ₹6,000 a year');
    expect(text).toMatch(/ESI: ₹[\d,]+ a year/);
    expect(text).toContain('Other deductions: ₹1,200 a year');
  });

  it('says so when both regimes come to the same tax', () => {
    const text = salaryText(result({ ctc: 500_000, state: 'delhi' }));
    expect(text).toContain('Both regimes come to the same tax.');
  });
});
