import type { Tool } from '@/data/types';

const meta = {
  slug: 'no-tax-on-tips-overtime-calculator',
  title: 'No Tax on Tips & Overtime Calculator (2025–2028)',
  h1: 'No Tax on Tips and Overtime Deduction Calculator',
  description:
    'Estimate the federal tax you save with the no tax on tips and overtime deductions, from real 2025–2028 brackets, with the phase-out, car loan and age 65 rules.',
  summary: 'See the federal tax you save on tips, overtime, car loan interest and at 65.',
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
    'schedule 1-a',
    'irs',
    'deduction',
    'federal tax',
    'car loan interest',
    'senior deduction',
    'tax',
  ],
  intro:
    'The One Big Beautiful Bill Act added four federal deductions for 2025 to 2028, all claimed on Schedule 1-A: qualified tips, the overtime premium, interest on a loan for a new US-assembled car, and an extra amount for people 65 or over. Enter your income, tips and overtime to see what you can deduct and how much federal income tax it saves, worked out from the year’s tax brackets and standard deduction.',
  howTo: [
    'Choose the tax year and your filing status. Married couples must file jointly to claim the tips, overtime and age 65 deductions.',
    'Enter your modified adjusted gross income (MAGI). For most people it is the adjusted gross income on Form 1040.',
    'Enter your qualified tips, then choose how your pay slip shows overtime: hours and rate, the premium, total time-and-a-half or double-time pay, or W-2 code TT.',
    'Check the four boxes that apply: a listed tipped job, voluntary tips, overtime federal law requires and a valid Social Security number.',
    'Open “Other deductions on the same form” for car loan interest or the age 65 deduction, and More options for itemized deductions.',
  ],
  faqs: [
    {
      q: 'How much tax does the tips and overtime deduction save?',
      a: 'It lowers your taxable income, so the saving depends on your tax bracket. A single filer in 2026 with $65,000 MAGI, $8,000 of tips and 200 overtime hours at $22 deducts $10,200. Taxable income falls from $48,900 to $38,700, and federal income tax from $5,620 to $4,396: a saving of $1,224.',
    },
    {
      q: 'How much can I deduct for tips?',
      a: 'Up to $25,000 of qualified tips per return for each year from 2025 to 2028, even for a married couple. Above $150,000 of MAGI ($300,000 if married filing jointly), the deduction is reduced by $100 for each full $1,000 over that line. The cut comes off your tips (up to $25,000), not off the $25,000 limit: a single filer with $10,000 of tips and $200,000 MAGI can deduct $5,000.',
    },
    {
      q: 'How much overtime is tax free?',
      a: 'Only the premium part that federal law requires: the extra half in time and a half. 200 overtime hours at a $22 regular rate give a $2,200 premium. If your pay slip shows total time-and-a-half pay, a third of it is the premium; for double time, a quarter. The limit is $12,500 a year ($25,000 joint), reduced by $100 for each full $1,000 of MAGI over $150,000 ($300,000 joint): with $162,500 MAGI and a $30,000 premium, you deduct $12,500 − $1,200 = $11,300.',
    },
    {
      q: 'Do I still pay Social Security and Medicare tax on tips and overtime?',
      a: 'Yes. These are income tax deductions only. Social Security and Medicare tax, and most state income taxes, still apply. The saving lowers the tax you owe; it is not a refund unless more was withheld from your pay than you owe.',
    },
    {
      q: 'Can I deduct the interest on my car loan?',
      a: 'Yes, up to $10,000 a year, for a loan taken out after 2024 to buy a new vehicle (a used one doesn’t qualify) with final assembly in the US. Above $100,000 MAGI ($200,000 joint), it shrinks by $200 for each $1,000 or part of $1,000: with $110,500 MAGI, $4,000 of interest gives a $1,800 deduction.',
    },
    {
      q: 'What is the extra deduction for people 65 or over?',
      a: '$6,000 for each person 65 or over (for 2026, born before January 2, 1962), less 6% of MAGI over $75,000 ($150,000 joint). A single filer with $95,000 MAGI gets $6,000 − $1,200 = $4,800. It comes on top of the usual extra standard deduction for age, and married couples must file jointly to claim it.',
    },
    {
      q: 'Do I need to itemize, and which years does it cover?',
      a: 'No. All four deductions come after the standard or itemized deduction, on Schedule 1-A and Form 1040 line 13a. They cover tax years 2025 to 2028. The 2028 brackets aren’t published yet, so for 2028 the calculator uses the 2027 figures and says so.',
    },
  ],
  disclaimer:
    'An estimate for planning only, from IRS Schedule 1-A, Notice 2025-69 and each year’s Revenue Procedure. It treats MAGI as your adjusted gross income and leaves out tax credits, the alternative minimum tax, self-employed rules and state taxes. It is not tax advice and is not connected with the IRS: check IRS.gov or a tax professional before you file.',
} satisfies Tool;

export default meta;
