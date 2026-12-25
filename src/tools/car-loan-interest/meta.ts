import type { Tool } from '@/data/types';

const meta = {
  slug: 'car-loan-interest-deduction-calculator',
  title: 'Car Loan Interest Deduction Calculator (2025–2028)',
  h1: 'Car Loan Interest Deduction Calculator',
  description:
    'Work out the interest you pay on a new car loan each year to 2028, how much of it you can deduct after the $10,000 limit and phase-out, and the tax it saves.',
  summary: 'See your car loan’s interest for each year, what you can deduct and the tax it saves.',
  category: 'finance',
  icon: 'car',
  region: 'US',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'auto loan',
    'car loan interest',
    'vehicle loan',
    'no tax on car loan interest',
    'schedule 1-a',
    'form 1098-vli',
    'obbba',
    'one big beautiful bill',
    'negative equity',
    'made in usa car',
    'irs',
    'tax',
  ],
  intro:
    'For tax years 2025 to 2028 you can deduct up to $10,000 a year of the interest on a loan for a new car that was assembled in the United States, whether or not you itemize. Enter the loan’s amount, rate and length, and this works out the interest you pay in each calendar year, the part that counts, what the income limit takes away and the federal income tax it saves. If you already have your lender’s statement, enter that figure instead.',
  howTo: [
    'Choose the tax year and your filing status, and enter your modified adjusted gross income (MAGI). For most people it is the adjusted gross income on Form 1040.',
    'Enter the amount you financed, the yearly rate, the number of monthly payments and when the first one is due. Or choose “My lender’s statement” and enter the interest it shows.',
    'If part of the loan paid for something else, such as what you still owed on a trade-in, enter that part. Its share of the interest is left out.',
    'Answer the four questions about the loan and the vehicle. If you aren’t sure where it was built, look at the window sticker or use the NHTSA link.',
    'Read the tax saved for your year, and the table with every year to 2028. More options takes itemized and other deductions.',
  ],
  faqs: [
    {
      q: 'How much car loan interest can I deduct?',
      a: 'Up to $10,000 a year for each tax return, single or joint, from 2025 to 2028. Most loans stay well under it: $40,000 at 7% over 72 months, first paid in February 2026, has $2,420.17 of interest in 2026. A single filer with $90,000 MAGI can deduct all of it and saves $532.44 of federal income tax, and $1,431.06 over the three years to 2028.',
    },
    {
      q: 'Which cars and loans qualify?',
      a: 'The loan has to be taken out after December 31, 2024 to buy the vehicle, and be secured by it with a first lien. The vehicle has to be new, with you as its first owner, have its final assembly in the United States and be a car, minivan, van, SUV, pickup or motorcycle rated under 14,000 pounds. You, your spouse or a relative must be expected to use it personally more than half the time. Used cars, leases and loans from close family don’t count.',
    },
    {
      q: 'How do I find out where my car was assembled?',
      a: 'Look for the final assembly point on the window sticker, or put the vehicle identification number (VIN) into the free decoder on NHTSA’s website and read the plant’s country. The brand tells you nothing: some American brands build in Mexico or Canada, and some Japanese, Korean and German ones build in the United States. You never need to enter the VIN on this page, but it has to go on your tax return.',
    },
    {
      q: 'What if I rolled my old car loan into the new one?',
      a: 'What you still owed on the trade-in (negative equity) doesn’t count, so its share of the interest comes out. If $4,000 of a $40,000 loan paid off the old car, 90% of every interest payment counts. Your down payment is taken off that part first. Sales tax, title fees, an extended warranty and GAP cover for the new car do count.',
    },
    {
      q: 'At what income does the deduction run out?',
      a: 'It shrinks by $200 for each $1,000, or part of $1,000, of MAGI over $100,000 ($200,000 on a joint return). Interest of $7,000 with $124,200 MAGI is cut by 25 × $200 = $5,000, which leaves $2,000. Above $149,000 ($249,000 joint) nothing is left, even with $10,000 of interest.',
    },
    {
      q: 'Can I still deduct the interest after I refinance?',
      a: 'Yes, if the first loan qualified and the new one is secured by the same vehicle, but only up to what you still owed on the first loan that day. If you borrowed more, enter the extra as the part that doesn’t count. If you refinance to add someone to the loan, that person can’t deduct their share.',
    },
    {
      q: 'How do I claim it, and do I need to itemize?',
      a: 'You don’t need to itemize. The deduction goes on Schedule 1-A, part IV, with the VIN, and comes off your income after the standard or itemized deduction. Lenders report interest of $600 or more on Form 1098-VLI and send you a copy by January 31. It lowers the tax you owe. It isn’t a refund of the interest, and it doesn’t cut Social Security or Medicare tax.',
    },
  ],
  disclaimer:
    'An estimate for planning only, from IRS Schedule 1-A, the final regulations (T.D. 10054) and each year’s Revenue Procedure. It treats MAGI as your adjusted gross income, keeps it the same every year and leaves out tax credits, the alternative minimum tax and state taxes. Your lender’s interest figure can differ a little. It is not tax advice and is not connected with the IRS: check IRS.gov or a tax professional before you file.',
} satisfies Tool;

export default meta;
