import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { LazyAccountProvider } from '@/components/account/lazy';
import { PreviewBanner } from '@/components/account/PreviewBanner';
import { TagManager } from '@/components/analytics/TagManager';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SearchHost } from '@/components/search/SearchHost';
import { ACCOUNTS_ENABLED, ADS_ENABLED, ADSENSE_CLIENT, SITE } from '@/config/site';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name}: Free Online Calculators, Image, PDF & QR Tools`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const page = (
    <>
      <SiteHeader />
      {/* Pages lay out their own width (Container), so sections can run edge to edge. */}
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
  return (
    // The theme script sets the .dark class before hydration, so <html> may differ from the server HTML.
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-fg">
        <a
          href="#main"
          className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-semibold text-fg shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        {ACCOUNTS_ENABLED && <PreviewBanner />}
        {/* Accounts are off on the live site: the provider and its code exist only in preview builds. */}
        {LazyAccountProvider ? <LazyAccountProvider>{page}</LazyAccountProvider> : page}
        <SearchHost />
        {/* Analytics: the live site only, and never while a calculator link is in the address. */}
        <TagManager />
        {ADS_ENABLED && (
          <Script
            async
            strategy="afterInteractive"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
            crossOrigin="anonymous"
          />
        )}
      </body>
    </html>
  );
}
