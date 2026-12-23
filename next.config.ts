import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Static HTML export: every page is prerendered into out/ and hosted free on Cloudflare Pages.
  output: 'export',
  // Cloudflare Pages serves folders with a trailing slash; keep URLs, canonicals and sitemap consistent.
  trailingSlash: true,
  images: { unoptimized: true },
  pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
  env: {
    // Accounts are a future feature, off unless NEXT_PUBLIC_ACCOUNTS_MODE=preview (src/config/site.ts).
    // Always inlined as a literal ('off' when unset), so an off build drops the account code.
    NEXT_PUBLIC_ACCOUNTS_MODE:
      process.env.NEXT_PUBLIC_ACCOUNTS_MODE === 'preview' ? 'preview' : 'off',
  },
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ['remark-gfm'],
  },
});

export default withMDX(nextConfig);
