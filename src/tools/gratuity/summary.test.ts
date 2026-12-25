import { describe, expect, it } from 'vitest';
import { calculateGratuity, type GratuityInput, type GratuityResult } from './logic';
import { EXAMPLE } from './state';
import { gratuityText, headline, serviceText } from './summary';

function result(input: Partial<GratuityInput> = {}): GratuityResult {
  const outcome = calculateGratuity({ ...EXAMPLE, ...input });
  if (outcome.status !== 'ok') throw new Error(outcome.status);
  return outcome.result;
}

describe('serviceText', () => {
  it('reads as people say it', () => {
    expect(serviceText(92)).toBe('7 years and 8 months');
    expect(serviceText(12)).toBe('1 year');
    expect(serviceText(13)).toBe('1 year and 1 month');
    expect(serviceText(8)).toBe('8 months');
    expect(serviceText(0)).toBe('0 years');
  });
});

describe('headline', () => {
  it('is what the law requires, even when the employer pays another amount', () => {
    expect(headline(result())).toEqual({ label: 'Gratuity due by law', value: '₹2,30,769' });
    expect(headline(result({ offered: 300_000 })).value).toBe('₹2,30,769');
    expect(headline(result({ years: 3 })).value).toBe('₹0');
  });

  it('is what the employer pays when the law requires nothing', () => {
    expect(headline(result({ years: 3, offered: 100_000 }))).toEqual({
      label: 'Gratuity the employer pays',
      value: '₹1,00,000',
    });
  });

  it('has a label before there is a result', () => {
    expect(headline(null)).toEqual({ label: 'Gratuity due by law', value: '—' });
  });
});

describe('gratuityText', () => {
  it('gives the wage, the service, the amount and the tax', () => {
    expect(gratuityText(result())).toBe(
      [
        'Gratuity',
        'Monthly basic pay and DA: ₹50,000',
        'Service: 7 years and 8 months, counted as 8 years',
        'Due by law: ₹2,30,769, all of it tax-free',
      ].join('\n'),
    );
  });

  it('says when the law counts a higher wage, and what the employer pays', () => {
    expect(
      gratuityText(result({ basic: 30_000, total: 80_000, years: 8, months: 0, offered: 200_000 })),
    ).toBe(
      [
        'Gratuity',
        'Monthly basic pay and DA: ₹30,000, counted as ₹40,000 (half of all pay)',
        'Service: 8 years',
        'Due by law: ₹1,84,615',
        'Employer pays: ₹2,00,000',
        'Tax-free: ₹1,84,615',
        'Taxable: ₹15,385',
      ].join('\n'),
    );
  });

  it('says why nothing is due', () => {
    expect(gratuityText(result({ years: 4, months: 2 }))).toBe(
      [
        'Gratuity',
        'Monthly basic pay and DA: ₹50,000',
        'Service: 4 years and 2 months',
        'Due by law: nothing, as leaving a permanent job takes 5 years',
      ].join('\n'),
    );
    expect(gratuityText(result({ job: 'fixed', years: 0, months: 11 }))).toContain(
      'Due by law: nothing, as a fixed-term job takes 1 year',
    );
    expect(gratuityText(result({ ending: 'disablement', years: 0, months: 6 }))).toContain(
      'Due by law: nothing, as a part year counts only when it is over 6 months',
    );
  });

  it('for an employer outside the law, gives the tax on what it pays', () => {
    expect(gratuityText(result({ covered: false, offered: 500_000 }))).toBe(
      [
        'Gratuity',
        'Average monthly basic pay and DA: ₹50,000',
        'Service: 7 years and 8 months',
        'Due by law: nothing, as the law doesn’t cover the employer',
        'Employer pays: ₹5,00,000',
        'Tax-free: ₹1,75,000',
        'Taxable: ₹3,25,000',
      ].join('\n'),
    );
  });
});
