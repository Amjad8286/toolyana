import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';
import { categories } from '@/data/categories';
import { posts } from '@/data/posts';
import { tools, toolsInCategory } from '@/data/tools';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const url = (p: string) => `${SITE.url}${p}`;
  const staticPages = [
    '/',
    '/tools/',
    '/calculators/',
    '/blog/',
    '/about/',
    '/contact/',
    '/privacy/',
    '/terms/',
    '/licenses/',
  ];
  return [
    ...staticPages.map((p) => ({ url: url(p) })),
    ...categories
      .filter((c) => toolsInCategory(c.slug).length > 0)
      .map((c) => ({ url: url(`/category/${c.slug}/`) })),
    ...tools.map((t) => ({ url: url(`/tools/${t.slug}/`), lastModified: t.updated })),
    ...posts.map((p) => ({
      url: url(`/blog/${p.slug}/`),
      lastModified: p.updatedDate ?? p.pubDate,
    })),
  ];
}
