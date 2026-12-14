import type { Metadata } from 'next';
import { SITE } from '@/config/site';

interface PageMeta {
  title: string;
  description: string;
  /** Path such as /tools/foo/ */
  path: string;
  type?: 'website' | 'article';
  noindex?: boolean;
}

const withSlash = (p: string) => (p.endsWith('/') ? p : `${p}/`);

/** Builds title, description, canonical, Open Graph and Twitter tags for a page. */
export function pageMetadata({
  title,
  description,
  path,
  type = 'website',
  noindex,
}: PageMeta): Metadata {
  const url = withSlash(path);
  return {
    // Titles that already contain the brand skip the "| Toolyana" template.
    title: title.includes(SITE.name) ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      url,
      type,
      siteName: SITE.name,
      images: ['/og-default.png'],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-default.png'] },
  };
}
