import { getTool } from './tools';
import type { IconName } from '@/components/icons/registry';

/** The hub's groups, in rail order. */
export const CALCULATOR_GROUPS = ['India', 'United States', 'Building', 'Developer'] as const;
export type CalculatorGroup = (typeof CALCULATOR_GROUPS)[number];

/**
 * The calculators of the suite, in the order the hub lists them, with the short names its chips
 * use. Each is a tool too (src/tools/<name>/meta.ts), with its own page; its component is in
 * src/components/calculator/registry.tsx.
 */
export const SUITE: readonly { slug: string; short: string; group: CalculatorGroup }[] = [
  { slug: 'gst-calculator', short: 'GST', group: 'India' },
  { slug: 'in-hand-salary-calculator', short: 'In-hand salary', group: 'India' },
  { slug: 'income-tax-calculator-india', short: 'Income tax', group: 'India' },
  { slug: 'gratuity-calculator', short: 'Gratuity', group: 'India' },
  { slug: '8th-pay-commission-salary-calculator', short: '8th Pay Commission', group: 'India' },
  {
    slug: 'no-tax-on-tips-overtime-calculator',
    short: 'Tips and overtime',
    group: 'United States',
  },
  {
    slug: 'car-loan-interest-deduction-calculator',
    short: 'Car loan interest',
    group: 'United States',
  },
  { slug: 'senior-deduction-calculator', short: 'Senior deduction', group: 'United States' },
  { slug: 'trump-account-calculator', short: 'Trump Account', group: 'United States' },
  { slug: 'roof-pitch-calculator', short: 'Roof pitch', group: 'Building' },
  { slug: 'llm-token-cost-calculator', short: 'LLM token cost', group: 'Developer' },
];

/** What the hub and the "More calculators" links need of each calculator (no page copy). */
export interface SuiteItem {
  slug: string;
  name: string;
  short: string;
  summary: string;
  group: CalculatorGroup;
  icon: IconName;
}

/** The hub page's title and description, as search results show them. */
export const HUB_META = {
  title: 'Calculators: GST, Salary, Tax, Roof Pitch & LLM Cost',
  description:
    'GST, salary, income tax and gratuity calculators for India, US tax deductions, Trump Accounts, roof pitch and LLM costs. Nothing leaves your device.',
};

export const isInSuite = (slug: string) => SUITE.some((c) => c.slug === slug);

/** Server-only: joins the suite with the tools' own names and summaries. */
export function suiteItems(): SuiteItem[] {
  return SUITE.map((c) => {
    const tool = getTool(c.slug);
    if (!tool) throw new Error(`The calculator suite lists ${c.slug}, which is not a tool`);
    return { ...c, name: tool.h1, summary: tool.summary, icon: tool.icon };
  });
}
