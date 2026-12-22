import type { Tool } from '@/data/types';

const meta = {
  slug: '8th-pay-commission-salary-calculator',
  title: '8th Pay Commission Salary Calculator 2026 (with Arrears)',
  h1: '8th Pay Commission Salary Calculator',
  description:
    'Calculate your expected 8th Pay Commission basic pay, gross salary and arrears from your current 7th CPC basic pay, DA and fitment factor. Free and instant.',
  summary: 'Estimate your new basic pay, salary hike and arrears under the 8th CPC.',
  category: 'finance',
  icon: 'indian-rupee',
  region: 'IN',
  updated: '2026-12-14',
  added: '2026-12-14',
  popularity: 20,
  keywords: [
    '8th cpc',
    'pay commission',
    'salary',
    'fitment factor',
    'da',
    'hra',
    'arrears',
    'central government',
    '7th cpc',
    'pay matrix',
  ],
  intro:
    'The 8th Central Pay Commission will revise pay for central government employees and pensioners, with an expected effective date of 1 January 2026. The final fitment factor has not been announced yet, so this calculator lets you compare scenarios. Enter your current basic pay and DA to see your estimated new basic pay, gross salary, monthly hike and arrears.',
  howTo: [
    'Enter your current basic pay under the 7th Pay Commission (from your pay slip).',
    'Enter your current DA rate. It is 63% from July 2026.',
    'Pick your city class (X, Y or Z) for HRA.',
    'Choose a fitment factor scenario or type your own.',
    'Enter the number of months of arrears you expect, counted from January 2026.',
  ],
  faqs: [
    {
      q: 'What is the fitment factor in the 8th Pay Commission?',
      a: 'The fitment factor is the multiplier applied to your current basic pay to get the new basic pay. The 7th CPC used 2.57. For the 8th CPC, figures between 1.92 and 2.86 are being discussed; the official number will come with the commission report.',
    },
    {
      q: 'What happens to DA after the 8th Pay Commission?',
      a: 'When a new pay commission is implemented, the accumulated DA is merged into the new basic pay through the fitment factor and DA restarts from 0%. That is why the hike in take-home pay is smaller than the fitment factor suggests.',
    },
    {
      q: 'When will the 8th Pay Commission be implemented?',
      a: 'It is expected to take effect from 1 January 2026, with arrears paid from that date once the government accepts the recommendations. The exact payment date depends on when the report is approved.',
    },
    {
      q: 'How are arrears calculated?',
      a: 'Arrears are the difference between your new and old monthly salary, multiplied by the number of months from the effective date until the new pay is actually paid. This calculator uses your current DA for the whole period, so real arrears may differ slightly.',
    },
    {
      q: 'What will the minimum basic pay be under the 8th CPC?',
      a: 'The current minimum basic pay is ₹18,000. With a fitment factor of 2.57 it would become ₹46,260; with 2.86 it would be ₹51,480.',
    },
  ],
  disclaimer:
    'Estimates only. The 8th Pay Commission has not published its final pay matrix or fitment factor. HRA rates after the revision are assumed to reset to 24% / 16% / 8%; you can change this in the calculator.',
} satisfies Tool;

export default meta;
