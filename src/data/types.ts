import type { IconName } from '@/components/icons/registry';

export type CategorySlug =
  'finance' | 'image' | 'pdf' | 'qr-barcode' | 'construction' | 'developer';
export type Region = 'US' | 'IN' | 'Global';
/** Every tool is free today; 'pro' is reserved for the future paid plan (off on the live site). */
export type ToolTier = 'free' | 'pro';

export interface Faq {
  q: string;
  a: string;
}

/** One tool's page copy and listing data. Lives in src/tools/<name>/meta.ts. */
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
  /** A name from the icon registry (src/components/icons/registry.ts) */
  icon: IconName;
  region?: Region;
  /** ISO date of last content review (shown on page, used in schema) */
  updated: string;
  /** ISO launch date; the tool shows a "New" badge for 30 days after it */
  added: string;
  /** Extra words people search for (synonyms, abbreviations); not shown */
  keywords?: string[];
  tier?: ToolTier;
  /** Higher comes first in "Popular tools"; defaults to 0 */
  popularity?: number;
  intro: string;
  howTo: string[];
  faqs: Faq[];
  /** Optional disclaimer shown under the tool */
  disclaimer?: string;
}

export interface Category {
  slug: CategorySlug;
  name: string;
  /** For chips and menus, where the full name is too long */
  shortName: string;
  description: string;
  icon: IconName;
  /** schema.org `applicationCategory` for its tools' WebApplication data */
  applicationCategory: string;
}

/** The small slice of a tool that cards, search and client components get (never the page copy). */
export interface ToolIndexItem {
  slug: string;
  name: string;
  summary: string;
  category: CategorySlug;
  categoryName: string;
  icon: IconName;
  region: Region;
  keywords: string[];
  tier: ToolTier;
  added: string;
  popularity: number;
  isNew: boolean;
}

export interface CategorySummary extends Category {
  /** Number of tools in the category */
  count: number;
}
