import { toolToSearchItem, type SearchItem } from '@/lib/search/logic';
import { sortedPosts } from './posts';
import { liveCategories, toolIndex } from './tools';

/**
 * Everything the search palette can find: tools, categories that have tools, and guides.
 * Built at build time into /search-index.json (src/app/search-index.json/route.ts).
 */
export function buildSearchIndex(): SearchItem[] {
  const tools = toolIndex().map(toolToSearchItem);
  const categories = liveCategories().map((c): SearchItem => ({
    kind: 'category',
    id: c.slug,
    title: c.name,
    description: c.description,
    href: `/category/${c.slug}/`,
    keywords: [c.shortName],
    icon: c.icon,
  }));
  const posts = sortedPosts().map((p): SearchItem => ({
    kind: 'post',
    id: p.slug,
    title: p.title,
    description: p.description,
    href: `/blog/${p.slug}/`,
    keywords: [],
    icon: 'file-text',
  }));
  return [...tools, ...categories, ...posts];
}
