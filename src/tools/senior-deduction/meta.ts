import type { Tool } from '@/data/types';

const meta = {
  slug: 'senior-deduction-calculator',
  title: 'Senior Deduction Calculator: $6,000 at 65+ (2025–2028)',
  h1: '$6,000 Senior Deduction Calculator',
  description:
    'See how much of the $6,000 senior deduction you get at 65 or over, after the income limit, with your standard deduction and the federal tax it saves to 2028.',
  summary: 'See your $6,000 deduction at 65 or over, after the income limit, and the tax it saves.',
  category: 'finance',
  icon: 'badge-dollar-sign',
  region: 'US',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'senior deduction',
    'over 65',
    'age 65',
    'elderly',
    'retired',
    'enhanced deduction for seniors',
    'senior bonus deduction',
    'social security tax',
    'standard deduction over 65',
    'schedule 1-a',
    'obbba',
    'irs',
    'tax',
  ],
  intro:
    'From 2025 to 2028, each person 65 or over can deduct an extra $6,000, or $12,000 for a couple who both qualify. It comes on top of the standard deduction and the usual extra at 65, and it shrinks as income rises. Enter your year of birth and income to see what you get, everything that comes off your income together, the federal income tax it saves and where the deduction runs out.',
  howTo: [
    'Choose the tax year and your filing status. Married people have to file a joint return to claim it.',
    'Enter your year of birth, and your spouse’s on a joint return. If you were born on January 1 and it matters for that year, the calculator asks.',
    'Enter your modified adjusted gross income (MAGI). For most people it is the adjusted gross income on Form 1040, which holds only the taxable part of Social Security.',
    'If you itemize, open More options and enter your itemized deductions.',
    'Read your deduction, the tax it saves and the table of what is left at other incomes.',
  ],
  faqs: [
    {
      q: 'How much is the senior deduction?',
      a: '$6,000 for each person 65 or over, so up to $12,000 for a couple, for tax years 2025 to 2028. It adds to what you already get. For 2026, a couple who file jointly, are both 65 or over and have $90,000 MAGI take $32,200 of standard deduction, $3,300 of the usual extra at 65 and $12,000 of this one: $47,500 in all. The $12,000 saves them $1,440 of federal income tax.',
    },
    {
      q: 'What is the income limit?',
      a: 'Each person’s $6,000 shrinks by 6% of the MAGI over $75,000, or over $150,000 on a joint return. With $95,000 a single filer gets $6,000 − $1,200 = $4,800. A couple with $160,000 gets $5,400 each, $10,800 together. Nothing is left at $175,000 single or $250,000 joint.',
    },
    {
      q: 'Who counts as 65 or over?',
      a: 'Anyone who reaches 65 by the end of the tax year. The IRS counts you as 65 the day before your birthday, so for 2026 it means born before January 2, 1962. The dates are January 2, 1961 for 2025, January 2, 1963 for 2027 and January 2, 1964 for 2028. You can still be working, and you don’t have to get Social Security.',
    },
    {
      q: 'Does this mean no tax on Social Security?',
      a: 'No. The law didn’t change how benefits are taxed: up to 85% of them can still be taxable, depending on your other income. This deduction lowers the income you pay tax on, wherever it comes from. For many retired people that leaves no federal income tax to pay, which is where the phrase comes from.',
    },
    {
      q: 'Can I claim it if I itemize, or file separately?',
      a: 'You can claim it whether you itemize or take the standard deduction. Married people have to file a joint return, so it isn’t available to those who file separately. Each person who claims it needs a Social Security number on the return.',
    },
    {
      q: 'Does it lower my adjusted gross income or Medicare premiums?',
      a: 'No. It comes off after your adjusted gross income, on Schedule 1-A, part V. So it doesn’t change how much of your Social Security is taxable or the income Medicare looks at for higher premiums. It lowers your income tax only, and it isn’t a refund by itself.',
    },
  ],
  disclaimer:
    'An estimate for planning only, from section 151(d)(5)(C) of the tax code, IRS Schedule 1-A and each year’s Revenue Procedure. It treats MAGI as your adjusted gross income and leaves out tax credits, the extra standard deduction for blindness, the alternative minimum tax, lower rates on capital gains and state taxes. It is not tax advice and is not connected with the IRS: check IRS.gov or a tax professional before you file.',
} satisfies Tool;

export default meta;
