export const SITE = {
  name: 'Toolyana',
  url: 'https://toolyana.com',
  tagline: 'Free online tools that just work',
  description:
    'Free, fast and private online tools: tax and salary calculators, image and PDF tools, QR codes and barcodes. Everything runs in your browser.',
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

/**
 * The Google Tag Manager container behind the site's analytics. It loads on the live site only
 * (SITE.url's host), so development, the e2e server and preview deployments are never counted:
 * see src/lib/analytics.ts.
 */
export const GTM_ID = 'GTM-PSNSKV7B';

export type AccountsMode = 'off' | 'preview';

/**
 * Accounts, plans and sign-in are a future feature, off on the live site: their pages 404, nothing
 * links to them and none of their code loads. NEXT_PUBLIC_ACCOUNTS_MODE=preview (local or staging
 * builds only) turns the screens on with sample data kept in the browser.
 */
export const ACCOUNTS_MODE: AccountsMode =
  process.env.NEXT_PUBLIC_ACCOUNTS_MODE === 'preview' ? 'preview' : 'off';
export const ACCOUNTS_ENABLED = ACCOUNTS_MODE !== 'off';
