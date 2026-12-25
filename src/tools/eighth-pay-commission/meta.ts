import type { Tool } from '@/data/types';
import { officialCopy } from './copy';
import { OFFICIAL } from './rates';

const meta = {
  slug: '8th-pay-commission-salary-calculator',
  title: '8th Pay Commission Salary Calculator 2026 (with Arrears)',
  h1: '8th Pay Commission Salary Calculator',
  description:
    'Project your 8th Pay Commission basic pay, pay in hand and month-by-month arrears from your 7th CPC level, DA and a fitment factor. For pensioners too.',
  summary: 'Project your new basic pay or pension, monthly gain and arrears under the 8th CPC.',
  category: 'finance',
  icon: 'indian-rupee',
  region: 'IN',
  updated: '2026-12-25',
  added: '2026-12-14',
  popularity: 20,
  keywords: [
    '8th cpc',
    'pay commission',
    'salary',
    'fitment factor',
    'da',
    'dearness relief',
    'hra',
    'arrears',
    'pension',
    'central government',
    '7th cpc',
    'pay matrix',
  ],
  intro:
    'The 8th Central Pay Commission was set up on 3 November 2025 to revise pay and pensions for central government employees, with 18 months to report. No fitment factor, pay matrix or start date has been announced: 1 January 2026 is only the expected start, going by past commissions. Choose your pay level or pension and a fitment factor to project your new basic pay, your pay now and after, and your arrears month by month at the DA in force each month.',
  howTo: [
    'Choose whether you are a serving employee or a pensioner.',
    'Pick your pay level and basic pay from the 7th CPC pay matrix, or type your basic pension.',
    'Set your city class, Transport Allowance and pension scheme to see pay in hand.',
    'Choose a fitment factor: drag the slider, type one, or tap a preset such as 2.57, the 7th CPC’s.',
    'Choose the months the arrears cover, and whether to include HRA.',
  ],
  faqs: [
    {
      q: 'What is the fitment factor in the 8th Pay Commission?',
      a: 'The number your basic pay is multiplied by to get the new basic pay. The 7th CPC used 2.57. For the 8th CPC nothing is decided: reported figures run from about 1.83, a broker estimate, to 3.833, a staff-side demand. At 2.57 a basic pay of ₹35,400 becomes ₹90,978; at 1.83 it becomes ₹64,782.',
    },
    {
      q: 'What happens to DA after the 8th Pay Commission?',
      a: 'DA is merged into the new basic pay through the fitment factor and restarts at 0%. So a factor has to be more than 1 + DA just to keep pay level: with DA at 63%, anything below 1.63 pays less than basic pay plus DA today. The new DA then rises twice a year again.',
    },
    {
      q: 'When will the 8th Pay Commission be implemented?',
      a: 'No date has been decided. The Commission was set up on 3 November 2025 with 18 months to report, so its report is due around May 2027, and the government then has to accept it. 1 January 2026 is the expected start date because the 6th and 7th Pay Commissions took effect on 1 January 2006 and 2016; arrears would be paid from it.',
    },
    {
      q: 'How are arrears calculated?',
      a: 'For each month from the start date to the month before the new pay is paid: the new basic pay (plus any new DA) less the basic pay and DA paid that month. DA was 60% from January 2026 and 63% from July 2026. For a basic pay of ₹35,400 at 2.57, January to December 2026 gives 6 × ₹34,338 + 6 × ₹33,276 = ₹4,05,684.',
    },
    {
      q: 'Is HRA included in the arrears?',
      a: 'Not by default. Under the 7th CPC, new pay was backdated to 1 January 2016, but the revised HRA and other allowances were paid only from 1 July 2017. Switch HRA on if you expect it to be backdated this time.',
    },
    {
      q: 'How is a pension revised?',
      a: 'The same way: the basic pension is multiplied by the fitment factor, and dearness relief restarts at 0%. A basic pension of ₹20,000 at 2.57 becomes ₹51,400, against ₹32,600 a month today with 63% relief, and arrears for 2026 come to ₹2,29,200.',
    },
    {
      q: 'What will the minimum basic pay be under the 8th CPC?',
      a: 'The 7th CPC minimum is ₹18,000. At 1.83 it would be ₹32,940; at 2.57, ₹46,260; at 2.86, ₹51,480. The real figure depends on the factor and pay matrix the Commission recommends and the government accepts.',
    },
  ],
  disclaimer:
    'A projection, not an official figure: the 8th Pay Commission has not reported, and no fitment factor, pay matrix or start date has been announced. DA, dearness relief, HRA and Transport Allowance today come from the government’s orders; DA from 2027, HRA after the revision and the factor are your assumptions. This site is not connected with the Government of India.',
  // Once there are official figures, the texts above give way to those of their stage.
  ...(OFFICIAL && officialCopy(OFFICIAL)),
} satisfies Tool;

export default meta;
