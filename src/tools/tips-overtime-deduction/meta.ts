import type { Tool } from '@/data/types';

const meta = {
  slug: 'no-tax-on-tips-overtime-calculator',
  title: 'No Tax on Tips & Overtime Calculator (2025–2028)',
  h1: 'No Tax on Tips and Overtime Deduction Calculator',
  description:
    'Estimate your federal deduction for qualified tips (up to $25,000) and overtime pay (up to $12,500, or $25,000 joint) under the One Big Beautiful Bill, with income phase-out.',
  summary: 'Estimate your new federal deduction for tips and overtime pay.',
  category: 'finance',
  icon: 'hand-coins',
  region: 'US',
  updated: '2026-12-25',
  added: '2026-12-14',
  popularity: 30,
  keywords: [
    'tips',
    'overtime',
    'obbba',
    'one big beautiful bill',
    'irs',
    'deduction',
    'federal tax',
    'tax',
  ],
  intro:
    'The One Big Beautiful Bill Act created two new federal deductions for tax years 2025 through 2028: one for qualified tips and one for the premium part of qualified overtime pay. Enter your income, tips and overtime below to estimate how much you can deduct and roughly how much federal income tax it saves.',
  howTo: [
    'Choose your filing status. Married couples must file jointly to claim either deduction.',
    'Enter your modified adjusted gross income (MAGI). For most people this is the AGI on your Form 1040.',
    'Enter the qualified tips you received during the year (shown on your W-2, 1099 or Form 4137).',
    'Enter your overtime: either the premium amount directly, or your overtime hours and regular hourly rate.',
    'Pick your federal tax bracket to see an estimate of the tax you save.',
  ],
  faqs: [
    {
      q: 'How much can I deduct for tips?',
      a: 'Up to $25,000 of qualified tips per return for each year from 2025 to 2028. Above $150,000 of MAGI ($300,000 if married filing jointly), the deduction is reduced by $100 for each full $1,000 over that line. The cut comes off your tips (up to $25,000), not off the $25,000 limit: a single filer with $10,000 of tips and $200,000 MAGI can deduct $5,000.',
    },
    {
      q: 'How much overtime is tax free?',
      a: 'Only the premium portion of overtime is deductible, for example the extra half in "time and a half". If you are paid double time, only the half-time premium federal law requires counts. The maximum deduction is $12,500 per year, or $25,000 if married filing jointly. Above $150,000 MAGI ($300,000 joint), the deduction is reduced by $100 for each full $1,000 over that line.',
    },
    {
      q: 'Do I still pay Social Security and Medicare tax on tips and overtime?',
      a: 'Yes. These are income tax deductions only. Payroll taxes (FICA) and most state income taxes still apply.',
    },
    {
      q: 'Do I need to itemize to claim these deductions?',
      a: 'No. Both deductions are available whether you take the standard deduction or itemize. You need a valid Social Security number, and married couples must file a joint return.',
    },
    {
      q: 'Which years does this apply to?',
      a: 'Tax years 2025, 2026, 2027 and 2028. The deductions are scheduled to expire after 2028 unless Congress extends them.',
    },
  ],
  disclaimer:
    'This is an estimate for planning only, based on IRS guidance for the One Big Beautiful Bill Act. Self-employed limits, occupation rules and state taxes are not modelled. Check IRS.gov or a tax professional before filing.',
} satisfies Tool;

export default meta;
