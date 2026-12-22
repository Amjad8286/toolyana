import { useEffect, useMemo, useState } from 'react';
import { toolsBySlug, type SearchItem } from '@/lib/search/logic';
import { loadSearchIndex } from './load-index';

/**
 * Names and details for tool slugs the browser remembers (recent, favourites). Client-only: the
 * page never ships the tool list, so this fetches /search-index.json, and only once there is
 * something to look up. Returns [] for no slugs, null while loading (or if the index cannot be
 * loaded), then the known tools in `slugs` order.
 */
export function useToolLookup(slugs: readonly string[]): SearchItem[] | null {
  const [index, setIndex] = useState<SearchItem[] | null>(null);
  const wanted = slugs.length > 0;

  useEffect(() => {
    if (!wanted || index) return;
    let live = true;
    void loadSearchIndex().then((items) => {
      if (live && items) setIndex(items);
    });
    return () => {
      live = false;
    };
  }, [wanted, index]);

  return useMemo(() => {
    if (!wanted) return [];
    return index ? toolsBySlug(index, slugs) : null;
  }, [wanted, index, slugs]);
}
