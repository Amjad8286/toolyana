import type { CategorySlug } from './categories';

export interface Faq {
  q: string;
  a: string;
}

export interface Tool {
  /** URL slug: /tools/<slug> */
  slug: string;
  /** <title> tag, ideally under 60 characters */
  title: string;
  h1: string;
  /** Meta description, ideally 140-160 characters */
  description: string;
  /** Short line for cards */
  summary: string;
  category: CategorySlug;
  icon: string;
  region?: 'US' | 'IN' | 'Global';
  /** ISO date of last content review (shown on page, used in schema) */
  updated: string;
  intro: string;
  howTo: string[];
  faqs: Faq[];
  /** Optional disclaimer shown under the tool */
  disclaimer?: string;
}

/**
 * Single source of truth for every tool.
 * Adding a tool = one entry here + one component registered in src/components/ToolRenderer.astro.
 * Pages, sitemap, category listings and related links all generate from this list.
 */
export const tools: Tool[] = [
  {
    slug: 'no-tax-on-tips-overtime-calculator',
    title: 'No Tax on Tips & Overtime Calculator (2025–2028)',
    h1: 'No Tax on Tips and Overtime Deduction Calculator',
    description:
      'Estimate your federal deduction for qualified tips (up to $25,000) and overtime pay (up to $12,500, or $25,000 joint) under the One Big Beautiful Bill, with income phase-out.',
    summary: 'Estimate your new federal deduction for tips and overtime pay.',
    category: 'finance',
    icon: '💵',
    region: 'US',
    updated: '2026-12-14',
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
        a: 'Up to $25,000 of qualified tips per return for each year from 2025 to 2028. The limit is reduced by $100 for every $1,000 of MAGI above $150,000 ($300,000 if married filing jointly).',
      },
      {
        q: 'How much overtime is tax free?',
        a: 'Only the premium portion of overtime is deductible, for example the extra half in "time and a half". The maximum deduction is $12,500 per year, or $25,000 if married filing jointly, and it phases out above $150,000 MAGI ($300,000 joint).',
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
  },
  {
    slug: '8th-pay-commission-salary-calculator',
    title: '8th Pay Commission Salary Calculator 2026 (with Arrears)',
    h1: '8th Pay Commission Salary Calculator',
    description:
      'Calculate your expected 8th Pay Commission basic pay, gross salary and arrears from your current 7th CPC basic pay, DA and fitment factor. Free and instant.',
    summary: 'Estimate your new basic pay, salary hike and arrears under the 8th CPC.',
    category: 'finance',
    icon: '🇮🇳',
    region: 'IN',
    updated: '2026-12-14',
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
  },
  {
    slug: 'image-resizer',
    title: 'Image Resizer – Resize JPG, PNG & WebP Online Free',
    h1: 'Free Online Image Resizer',
    description:
      'Resize images to exact pixels or a percentage, keep the aspect ratio, and convert to JPG, PNG or WebP. Runs in your browser, so your photos are never uploaded.',
    summary: 'Resize and convert JPG, PNG and WebP images in your browser.',
    category: 'image',
    icon: '📐',
    region: 'Global',
    updated: '2026-12-14',
    intro:
      'Resize any photo to an exact width and height, or scale it by percentage, and download it as JPG, PNG or WebP. Everything happens on your device, so your images stay private and the tool works even on slow connections.',
    howTo: [
      'Drop an image onto the box or click to choose one (JPG, PNG, WebP, GIF or BMP).',
      'Choose to resize by pixels or by percentage.',
      'Keep "Lock aspect ratio" on to avoid stretching the image.',
      'Pick the output format and quality.',
      'Click Resize, then Download.',
    ],
    faqs: [
      {
        q: 'Are my images uploaded to a server?',
        a: 'No. The image is resized with your browser’s built-in canvas, so the file never leaves your device.',
      },
      {
        q: 'Which format should I choose?',
        a: 'Use JPG for photos, PNG for screenshots, logos or images that need transparency, and WebP for the smallest files on websites.',
      },
      {
        q: 'Will resizing reduce quality?',
        a: 'Making an image smaller keeps it sharp. Making it much larger than the original can look blurry, because new pixels have to be invented.',
      },
      {
        q: 'How do I reduce the file size in KB?',
        a: 'Lower the dimensions, choose JPG or WebP, and reduce the quality slider to around 70–80%. The new file size is shown before you download.',
      },
    ],
  },
];

export const getTool = (slug: string) => tools.find((t) => t.slug === slug);

export const toolsInCategory = (category: string) => tools.filter((t) => t.category === category);

export const relatedTools = (tool: Tool, limit = 4) => {
  const same = tools.filter((t) => t.slug !== tool.slug && t.category === tool.category);
  const others = tools.filter((t) => t.slug !== tool.slug && t.category !== tool.category);
  return [...same, ...others].slice(0, limit);
};
