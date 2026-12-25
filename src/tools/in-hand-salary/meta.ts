import type { Tool } from '@/data/types';

const meta = {
  slug: 'in-hand-salary-calculator',
  title: 'In-Hand Salary Calculator 2026-27: CTC to Take-Home Pay',
  h1: 'In-Hand Salary Calculator',
  description:
    'Turn your CTC into monthly in-hand pay for 2026-27 under the new or old tax regime, with PF at the ₹25,000 ceiling, gratuity, professional tax and HRA.',
  summary: 'Your monthly take-home from your CTC, with PF, tax and both regimes compared.',
  category: 'finance',
  icon: 'wallet',
  region: 'IN',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 24,
  keywords: [
    'take home salary',
    'in hand salary',
    'net salary',
    'ctc',
    'salary calculator',
    'income tax',
    'new tax regime',
    'old tax regime',
    'pf',
    'epf',
    'gratuity',
    'professional tax',
    'hra',
    'tds',
    'india',
  ],
  intro:
    'Your CTC is not what reaches your bank account. Your employer’s PF and gratuity come out of it first, then your own PF, professional tax and income tax. This calculator works out your in-hand pay a month and a year for tax year 2026-27, the first under the Income-tax Act, 2025. It uses the PF wage ceiling of ₹25,000 from 17 September 2026, the labour codes’ 50% wage rule, and each state’s professional tax, and it compares the new and old regimes for you. Your figures stay in your browser.',
  howTo: [
    'Enter your yearly CTC, or switch to Pay slip and enter your monthly basic, HRA and other allowances.',
    'Choose the new or old tax regime, and your state for professional tax.',
    'For the old regime, add your rent, 80C investments, health insurance, NPS and home-loan interest.',
    'Open More options to change the basic share, variable pay, PF basis, employer NPS or the 50% wage rule.',
    'Read your in-hand pay, the two regimes side by side and the working, then copy the result, copy a link or print it.',
  ],
  faqs: [
    {
      q: 'How do I work out in-hand salary from CTC?',
      a: 'Take out what your employer pays on your behalf, then what comes off your pay. For a CTC of ₹12,00,000 with basic at half, employer PF is ₹36,000 and gratuity ₹28,846, which leaves gross pay of ₹11,35,154. Your own PF (₹36,000) and Maharashtra’s professional tax (₹2,500) come off that. Under the new regime the income tax is nil, so you take home ₹10,96,654 a year, or ₹91,388 a month.',
    },
    {
      q: 'Is a salary of ₹12 lakh tax-free in the new regime?',
      a: 'Taxable income up to ₹12 lakh is, for residents: the rebate in section 156 (earlier 87A) takes the tax to nil. With the ₹75,000 standard deduction, that covers salaries up to ₹12,75,000. Just above the line, marginal relief limits the tax to the income over ₹12 lakh, plus 4% cess. On a CTC of ₹13,60,000, taxable income is ₹12,16,310, so the tax is ₹16,310 plus cess, ₹16,960.',
    },
    {
      q: 'How much PF is deducted from my salary now?',
      a: '12% of your PF wage, which most employers cap at the wage ceiling. The ceiling rose from ₹15,000 to ₹25,000 a month on 17 September 2026, so PF on it went from ₹1,800 to ₹3,000 a month, and your employer adds the same. If you were employed before that date, this tax year mixes the two amounts. Some employers take PF on the full basic instead: choose that in More options.',
    },
    {
      q: 'What is the 50% wage rule?',
      a: 'Under the Code on Wages, 2019, the wage used for PF and gratuity is at least half of your total pay: allowances such as HRA and conveyance above half are added back to it. With basic at 30% of an ₹8,00,000 CTC (₹2,40,000), PF and gratuity are worked out on ₹3,90,610 instead, and you take home ₹58,893 a month. Employers differ in how they apply it, so you can switch it off.',
    },
    {
      q: 'Which tax regime is better for me?',
      a: 'It depends on your deductions. The old regime allows HRA, 80C, 80D, NPS and home-loan interest; the new one has lower rates, a ₹75,000 standard deduction and the ₹12 lakh rebate. On a ₹12,00,000 CTC with ₹25,000 a month rent in Mumbai, ₹1.5 lakh in 80C (PF included), ₹25,000 of health insurance and ₹50,000 in NPS, the old regime’s tax is ₹37,470 and the new regime’s is nil. The calculator compares both for your own figures.',
    },
    {
      q: 'How much professional tax will I pay?',
      a: 'It depends on your state and your pay. Maharashtra and Karnataka charge ₹2,500 a year above their thresholds (₹200 a month and ₹300 in February), Telangana ₹150 or ₹200 a month and Gujarat ₹200. Delhi, Haryana, Uttar Pradesh and Rajasthan charge none, and Odisha stopped on 1 April 2026. The Constitution caps it at ₹2,500 a year, and it is deductible only in the old regime.',
    },
    {
      q: 'Is gratuity part of my in-hand salary?',
      a: 'No. Many employers include it in CTC at 15 days’ wages for each year of service, the wage × 15 ÷ 26 ÷ 12 a year: ₹28,846 on a wage of ₹6,00,000. It is paid only when you leave, and only if you have served long enough to qualify, so it never reaches your monthly pay.',
    },
  ],
  disclaimer:
    'An estimate, not tax or payroll advice. Your employer’s salary structure, its PF and gratuity rules and the tax it deducts each month can differ. This does not cover other income, capital gains, perquisites such as a company car or housing, or non-residents. Check your pay slip and Form 130 (earlier Form 16), or ask a tax professional. Toolyana is not connected with the Income Tax Department, EPFO, ESIC or any government.',
} satisfies Tool;

export default meta;
