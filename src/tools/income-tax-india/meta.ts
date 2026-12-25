import type { Tool } from '@/data/types';

const meta = {
  slug: 'income-tax-calculator-india',
  title: 'Income Tax Calculator India 2026-27: New vs Old Regime',
  h1: 'Income Tax Calculator for India',
  description:
    'Work out your income tax for 2026-27 in the new and old regimes: salary, rent, freelance income and capital gains, with the tax left to pay or refund due.',
  summary: 'Your tax in the new and old regimes, with rent, business income and capital gains.',
  category: 'finance',
  icon: 'landmark',
  region: 'IN',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'income tax',
    'tax calculator',
    'new tax regime',
    'old tax regime',
    'tax year 2026-27',
    'fy 2026-27',
    'tax slab',
    'income tax slab',
    'section 87a',
    'rebate',
    'capital gains tax',
    'advance tax',
    'tds',
    'itr',
    'budget 2027',
    '44ada',
    'freelancer tax',
    'house property',
    'india',
  ],
  intro:
    'Work out your income tax for tax year 2026-27, the first under the Income-tax Act, 2025, in the new and old regimes side by side. Start with your salary, other income and the tax already taken from it. Then add what applies to you: deductions, rent, freelance or business income, and capital gains, which have their own rates. You see which regime costs less, your tax slab by slab, and what is left to pay or due back to you. Your figures stay in your browser.',
  howTo: [
    'Choose your age group, then enter your salary or pension and your interest, dividends and other income for the year.',
    'Enter the tax already paid: TDS, TCS and any advance tax.',
    'Open Deductions, Rent from property, Freelance or business income, or Capital gains, and fill in what applies to you.',
    'Compare the new and old regimes. The one with less tax is shown first; pick the other under “Show” to see its working.',
    'Read what is left to pay or your refund, and the tax in each slab, then copy the result, copy a link or print it.',
  ],
  faqs: [
    {
      q: 'How much income tax do I pay on a salary of ₹15 lakh?',
      a: '₹97,500 in the new regime for 2026-27. The ₹75,000 standard deduction leaves ₹14,25,000: nothing on the first ₹4 lakh, 5% on the next ₹4 lakh, 10% on the next and 15% on the last ₹2,25,000. That is ₹93,750, plus 4% cess. The old regime comes to ₹2,57,400 before any deductions of your own, and costs less only with more than about ₹5.44 lakh of them.',
    },
    {
      q: 'Is income up to ₹12 lakh really tax-free?',
      a: 'In the new regime, for most income of people resident in India, yes. The rebate in section 156 (earlier 87A) takes off up to ₹60,000 of tax when total income is ₹12 lakh or less, which covers a salary of ₹12,75,000. It doesn’t take off tax on capital gains: with a ₹9 lakh salary and ₹1 lakh of short-term gains on shares, you still pay ₹20,800. And all your gains count towards the ₹12 lakh, even the part that isn’t taxed.',
    },
    {
      q: 'How are capital gains taxed?',
      a: 'At their own rates, the same in both regimes. Listed shares and equity funds held up to a year are taxed at 20%. Held longer, they are taxed at 12.5% on what is over ₹1,25,000 in the year. Long-term gains on property, gold and other assets are taxed at 12.5%. If your other income doesn’t use up your basic exemption, the rest of it comes off your gains.',
    },
    {
      q: 'How is freelance or business income taxed?',
      a: 'You can pay tax on your real profit, or on a share of your receipts under section 58 (earlier 44AD and 44ADA) without keeping books. For listed professions such as doctors, lawyers, engineers, accountants and IT consultants it is half of receipts, up to ₹50 lakh, or ₹75 lakh with 5% or less in cash. Other small businesses take 6% of what came by bank or online and 8% of cash, up to ₹2 crore, or ₹3 crore with little cash. Receipts of ₹29 lakh from a profession are taxed as ₹14,50,000 of income: ₹1,01,400 in the new regime.',
    },
    {
      q: 'I have a loan on a flat I rent out. Does the loss reduce my tax?',
      a: 'Only in the old regime. Rent less property tax, less 30% for repairs, less the loan interest can come to a loss. The old regime takes up to ₹2 lakh of it off your other income, and the rest can come off income from property for eight years. In the new regime, interest can bring your rent down to nil but no further, and the loss isn’t carried forward.',
    },
    {
      q: 'Can I switch between the regimes every year?',
      a: 'Without business income, yes: you choose each year in a return filed on time, by 31 July. With freelance or business income, you can leave the new regime by the return’s due date (31 August if you need no audit) and that choice stays. You can go back once, and after that the old regime is closed to you while you have business income.',
    },
    {
      q: 'Will the 2027 Budget change this?',
      a: 'Not for 2026-27. A Budget usually sets rates for the tax year that starts in April, and they are only proposals until Parliament passes the Finance Act. The figures here are the law in force for income up to 31 March 2027.',
    },
  ],
  disclaimer:
    'An estimate for individuals resident in India, not tax advice. It leaves out crypto and lottery winnings, agricultural income, indexation on older property, relief for salary arrears, interest for paying late and income from abroad. Check it against Form 168 (earlier Form 26AS) and the income tax site before you file, or ask a tax professional. Toolyana is not connected with the Income Tax Department or any government.',
} satisfies Tool;

export default meta;
