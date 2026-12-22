import type { SearchItem } from '@/lib/search/logic';

let pending: Promise<SearchItem[] | null> | null = null;

function isSearchItem(x: unknown): x is SearchItem {
  const o = x as Partial<SearchItem> | null;
  return (
    typeof o === 'object' &&
    o !== null &&
    typeof o.id === 'string' &&
    typeof o.title === 'string' &&
    typeof o.href === 'string' &&
    typeof o.description === 'string' &&
    Array.isArray(o.keywords)
  );
}

/**
 * Fetches /search-index.json once per page session and caches it. Resolves to null when it cannot
 * be loaded (offline, bad deploy); a later call then tries again.
 */
export function loadSearchIndex(): Promise<SearchItem[] | null> {
  pending ??= fetch('/search-index.json')
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
    .then((data: unknown) => {
      if (!Array.isArray(data)) throw new Error('Unexpected search index');
      return data.filter(isSearchItem);
    })
    .catch(() => {
      pending = null;
      return null;
    });
  return pending;
}
