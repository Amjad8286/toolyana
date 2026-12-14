export const SITE = {
  name: 'Toolyana',
  url: 'https://toolyana.com',
  tagline: 'Free online tools that just work',
  description:
    'Free, fast and private online tools: tax and salary calculators, image tools and PDF tools. Everything runs in your browser.',
  contactEmail: 'hello@toolyana.com',
  /** Studio CTA shown in the footer, for the software development business. */
  studioUrl: 'https://studio.toolyana.com',
};

/**
 * AdSense publisher id, e.g. "ca-pub-1234567890123456".
 * Leave NEXT_PUBLIC_ADSENSE_CLIENT empty until the site is approved: no ad script is loaded
 * and ad slots render nothing in production (dashed placeholders in dev).
 */
export const ADSENSE_CLIENT: string = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? '';
export const ADS_ENABLED = ADSENSE_CLIENT.startsWith('ca-pub-');
