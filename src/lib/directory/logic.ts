import { REGIONS } from '@/data/regions';
import type { CategorySlug, Region, ToolIndexItem } from '@/data/types';
import { scoreItem, tokenize, toolToSearchItem, type SearchItem } from '@/lib/search/logic';

export type SortKey = 'popular' | 'az' | 'newest';

/** What the directory shows. Lives in the URL: `?q=&category=&region=&sort=&fav=1`. */
export interface DirectoryState {
  q: string;
  category: CategorySlug | 'all';
  region: Region | 'all';
  sort: SortKey;
  favouritesOnly: boolean;
}

export const DEFAULT_DIRECTORY_STATE: DirectoryState = {
  q: '',
  category: 'all',
  region: 'all',
  sort: 'popular',
  favouritesOnly: false,
};

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'az', label: 'A–Z' },
  { value: 'newest', label: 'Newest' },
];

const SORT_KEYS = SORT_OPTIONS.map((o) => o.value);
const REGION_VALUES = REGIONS.map((r) => r.value);

// One SearchItem per tool, so the search module's per-item cache survives between keystrokes.
const searchable = new WeakMap<ToolIndexItem, SearchItem>();
function searchItemFor(item: ToolIndexItem): SearchItem {
  let s = searchable.get(item);
  if (!s) {
    s = toolToSearchItem(item);
    searchable.set(item, s);
  }
  return s;
}

// A fixed locale, so the server's HTML and the browser sort names the same way.
const byName = (a: ToolIndexItem, b: ToolIndexItem) => a.name.localeCompare(b.name, 'en');
const byPopularity = (a: ToolIndexItem, b: ToolIndexItem) =>
  b.popularity - a.popularity || byName(a, b);

function inRegion(item: ToolIndexItem, region: DirectoryState['region']): boolean {
  if (region === 'all' || item.region === region) return true;
  // A country filter still lists tools that work anywhere.
  return region !== 'Global' && item.region === 'Global';
}

/**
 * The tools to show, in order. A query keeps matching tools only; with the default sort they are
 * ordered by relevance, otherwise by the chosen sort.
 */
export function filterAndSort(
  items: readonly ToolIndexItem[],
  s: DirectoryState,
  favourites: readonly string[],
): ToolIndexItem[] {
  const tokens = tokenize(s.q);
  const saved = new Set(favourites);
  const rows: { item: ToolIndexItem; score: number }[] = [];
  for (const item of items) {
    if (s.category !== 'all' && item.category !== s.category) continue;
    if (!inRegion(item, s.region)) continue;
    if (s.favouritesOnly && !saved.has(item.slug)) continue;
    const score = tokens.length > 0 ? scoreItem(searchItemFor(item), tokens, s.q) : 0;
    if (tokens.length > 0 && score === 0) continue;
    rows.push({ item, score });
  }
  const compare: Record<SortKey, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
    popular: (a, b) => b.score - a.score || byPopularity(a.item, b.item),
    az: (a, b) => byName(a.item, b.item),
    newest: (a, b) => b.item.added.localeCompare(a.item.added) || byPopularity(a.item, b.item),
  };
  return rows.sort(compare[s.sort]).map((r) => r.item);
}

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return allowed.find((a) => a === value);
}

/** Reads the state from a query string. Unknown or missing values fall back to the defaults. */
export function parseDirectoryState(search: string, categories: readonly string[]): DirectoryState {
  const p = new URLSearchParams(search);
  const D = DEFAULT_DIRECTORY_STATE;
  return {
    // Not trimmed: the field shows this value, and a trailing space is part of typing a phrase.
    q: p.get('q') ?? D.q,
    category: (pick(p.get('category'), categories) as CategorySlug | undefined) ?? D.category,
    region: pick(p.get('region'), REGION_VALUES) ?? D.region,
    sort: pick(p.get('sort'), SORT_KEYS) ?? D.sort,
    favouritesOnly: p.get('fav') === '1',
  };
}

/** The query string for a state: `''` for the defaults, otherwise `?…` with only what differs. */
export function serializeDirectoryState(s: DirectoryState): string {
  const D = DEFAULT_DIRECTORY_STATE;
  const p = new URLSearchParams();
  if (s.q !== D.q) p.set('q', s.q);
  if (s.category !== D.category) p.set('category', s.category);
  if (s.region !== D.region) p.set('region', s.region);
  if (s.sort !== D.sort) p.set('sort', s.sort);
  if (s.favouritesOnly) p.set('fav', '1');
  const text = p.toString();
  return text ? `?${text}` : '';
}

/** "1 tool", "3 tools". */
export function toolCountLabel(n: number): string {
  return `${n} ${n === 1 ? 'tool' : 'tools'}`;
}
