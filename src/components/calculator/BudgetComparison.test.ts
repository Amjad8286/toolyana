import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PROPOSED, TAX_YEARS, type BudgetProposal } from '@/lib/india-tax/rates';
import { BudgetComparison } from './BudgetComparison';

// Made up for this test: no Budget has proposed these.
const proposal: BudgetProposal = {
  rules: { ...TAX_YEARS[0]!.value, label: '2099-00' },
  announced: '2099-02-01',
  source: { label: 'Finance Bill, 2099', href: 'https://example.com/bill.pdf' },
};
const taxes = {
  now: { new: 105_300, old: 273_000 },
  proposed: { new: 101_400, old: 273_000 },
};

const html = (props: Parameters<typeof BudgetComparison>[0]) =>
  renderToStaticMarkup(createElement(BudgetComparison, props));
const text = (markup: string) => markup.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

describe('BudgetComparison', () => {
  it('shows both regimes now and as proposed, the change, and the Finance Bill', () => {
    const markup = html({ year: '2026-27', proposal, taxes });
    expect(text(markup)).toContain('Proposed in the Budget, not law yet');
    expect(text(markup)).toContain('|New regime|Old regime|');
    expect(text(markup)).toContain('|2026-27, now|₹1,05,300|₹2,73,000|');
    expect(text(markup)).toContain('|2099-00, proposed|₹1,01,400|₹2,73,000|');
    expect(text(markup)).toContain('|Change|₹3,900 less|No change|');
    expect(text(markup)).toContain('1 February 2099');
    expect(markup).toContain('href="https://example.com/bill.pdf"');
  });

  it('says when a proposal costs more', () => {
    const more = { ...taxes, proposed: { new: 110_300, old: 273_000 } };
    expect(text(html({ year: '2026-27', proposal, taxes: more }))).toContain(
      '|Change|₹5,000 more|',
    );
  });

  it('shows nothing without a proposal or an income', () => {
    expect(html({ year: '2026-27', proposal: null, taxes })).toBe('');
    expect(html({ year: '2026-27', proposal, taxes: null })).toBe('');
  });

  it('a proposal is for a year after the last one in force, dated, with an official link', () => {
    const last = TAX_YEARS.at(-1)!.value.label;
    // The site's own as well, from Budget day until the Finance Act.
    for (const p of [proposal, ...(PROPOSED ? [PROPOSED] : [])]) {
      expect(p.rules.label).toMatch(/^\d{4}-\d{2}$/);
      expect(p.rules.label > last).toBe(true);
      expect(p.announced).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.source.href).toMatch(/^https:\/\//);
    }
  });
});
