import type { Tool } from '@/data/types';

const meta = {
  slug: 'gratuity-calculator',
  title: 'Gratuity Calculator India: New Labour Code Rules and Tax',
  h1: 'Gratuity Calculator for India',
  description:
    'Work out the gratuity due when a job ends, under the new labour codes: 15 days’ wages a year, the 50% wage rule, fixed-term jobs and how much is tax-free.',
  summary: 'What an employer owes when a job ends, and how much of it is tax-free.',
  category: 'finance',
  icon: 'briefcase-business',
  region: 'IN',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'gratuity',
    'gratuity formula',
    'new labour code',
    'labour codes',
    'code on social security',
    'payment of gratuity act',
    '15/26',
    '4 years 240 days',
    'fixed term employment',
    'fte',
    'resignation',
    'retirement',
    'full and final settlement',
    'gratuity tax',
    '20 lakh',
    'ctc',
    'india',
  ],
  intro:
    'Work out the gratuity due when a job ends in India, under the Code on Social Security that replaced the Payment of Gratuity Act on 21 November 2025. Enter the last monthly basic pay and DA and the length of service. The calculator applies the rules for permanent and fixed-term jobs, for disability and death, the 50% wage rule and the ₹20 lakh limit, and shows how much is tax-free. Your figures stay in your browser.',
  howTo: [
    'Enter the last monthly basic pay and dearness allowance. If they are less than half of all pay, enter all pay for that month too.',
    'Enter the years and months of service. For 6 months and some days, enter 7 months.',
    'Choose a permanent or fixed-term job, and whether it ends by leaving, disability or death.',
    'If the employer has fewer than 10 employees, untick that box and enter what it pays.',
    'Read the gratuity due, the tax and the table for other years of service, then copy the result, copy a link or print it.',
  ],
  faqs: [
    {
      q: 'How is gratuity calculated?',
      a: 'Take the last monthly basic pay and DA, multiply by 15, divide by 26, and multiply by the years of service. On ₹50,000 that is ₹28,846 for each year, so 7 years and 8 months, which count as 8 years, come to ₹2,30,769. Part of a year counts as a whole one only when it is over six months. The most the law requires is ₹20 lakh.',
    },
    {
      q: 'Can I get gratuity if I leave before 5 years?',
      a: 'From a permanent job, usually not. No minimum applies after a death or a disability, and a working journalist needs three years. If you leave in your fifth year after working 240 days in the last 12 months (190 where the workplace opens fewer than six days a week), the High Courts of Madras, Kerala and Delhi have counted that as five years, under the earlier law. The Supreme Court hasn’t settled it, so an employer may refuse.',
    },
    {
      q: 'Does a fixed-term employee get gratuity after one year?',
      a: 'Yes. Since 21 November 2025 a fixed-term job needs one year of service instead of five. A one-year contract at ₹50,000 a month brings ₹28,846. That is for a written contract with an end date, made with the employer. Work through a contractor still takes five years, and the contractor pays the gratuity.',
    },
    {
      q: 'What is the 50% wage rule?',
      a: 'If HRA, conveyance, bonus, overtime, the employer’s PF and similar pay come to more than half of all pay, the part above half counts as wages. With basic pay of ₹30,000 out of ₹80,000, gratuity is worked out on ₹40,000: ₹1,84,615 after 7 years and 8 months, instead of ₹1,38,462. The labour ministry says this covers every job that ends on or after 21 November 2025, for all its years of service, including those before that date.',
    },
    {
      q: 'Is gratuity taxable?',
      a: 'What the law requires is tax-free, so up to ₹20 lakh, and anything above it is taxed as salary: if the law requires ₹2,30,769 and you get ₹3,00,000, then ₹69,231 is taxable. From an employer outside the law, the tax-free part is the least of three amounts: what you get, ₹20 lakh less any gratuity that was tax-free before, and half a month’s average basic pay and DA for each full year. Gratuity under the government’s own pension rules is all tax-free.',
    },
    {
      q: 'Can an employer refuse to pay gratuity?',
      a: 'Only in the cases the law lists. If you were dismissed for causing damage or loss, it can keep back that amount. If you were dismissed for violence or riotous behaviour, or for an offence of moral turpitude in the course of your work, it can keep back part or all of it. Leaving without notice isn’t on the list.',
    },
    {
      q: 'When must gratuity be paid?',
      a: 'Within 30 days of the day it becomes due. After that the employer owes simple interest, unless the delay was your fault. Apply in writing within 30 days if you can; under the Central Rules that is Form IV, and a late claim is still valid. If you disagree on the amount, the labour department’s competent authority decides.',
    },
  ],
  disclaimer:
    'An estimate, not legal or tax advice. It doesn’t cover seasonal or piece-rated work, pay reduced after a disability, or government staff, who have their own rules. A contract or company policy can give more than the law. Check with the employer or the labour department. Toolyana is not connected with the Ministry of Labour and Employment, the Income Tax Department or any government.',
} satisfies Tool;

export default meta;
