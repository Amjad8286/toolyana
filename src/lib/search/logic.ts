/** Site search: pure matching and ranking, used by the command palette and the tools directory. */
import type { IconName } from '@/components/icons/registry';
import type { ToolIndexItem } from '@/data/types';

export type SearchKind = 'tool' | 'category' | 'post';

export interface SearchItem {
  kind: SearchKind;
  id: string;
  title: string;
  description: string;
  href: string;
  keywords: string[];
  icon?: IconName;
  /** Tools: the category name. Matched, and shown under the title. */
  group?: string;
  popularity?: number;
}

/** Lowercase, accents and punctuation removed, `&` spelled out, single spaces: "Résumé & CV!" → "resume and cv". */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokenize(query: string): string[] {
  const text = normalize(query);
  return text ? text.split(' ') : [];
}

interface Prepared {
  title: string;
  words: string[];
  keywords: string[];
  keywordWords: string[];
  group: string[];
  description: string;
}

// Items are immutable once built, so their normalised text is worked out once, not per keystroke.
const prepared = new WeakMap<SearchItem, Prepared>();

function prepare(item: SearchItem): Prepared {
  let p = prepared.get(item);
  if (!p) {
    const title = normalize(item.title);
    const keywords = item.keywords.map(normalize);
    p = {
      title,
      words: title.split(' '),
      keywords,
      keywordWords: keywords.flatMap((k) => k.split(' ')),
      group: normalize(item.group ?? '')
        .split(' ')
        .filter(Boolean),
      description: normalize(item.description),
    };
    prepared.set(item, p);
  }
  return p;
}

/**
 * How well `item` matches: 0 unless every token matches somewhere. Each token scores by where it
 * matches best (title start 40, title word 30, keyword word 20, inside the title 15, inside a
 * keyword 10, category word 8, description 4), plus 100 when the query is the exact title.
 */
export function scoreItem(item: SearchItem, tokens: readonly string[], query?: string): number {
  if (tokens.length === 0) return 0;
  const p = prepare(item);
  const phrase = query === undefined ? tokens.join(' ') : normalize(query);
  let score = phrase === p.title ? 100 : 0;
  for (const t of tokens) {
    if (p.title.startsWith(t)) score += 40;
    else if (p.words.some((w) => w.startsWith(t))) score += 30;
    else if (p.keywordWords.some((w) => w.startsWith(t))) score += 20;
    else if (p.title.includes(t)) score += 15;
    else if (p.keywords.some((k) => k.includes(t))) score += 10;
    else if (p.group.some((g) => g.startsWith(t))) score += 8;
    else if (p.description.includes(t)) score += 4;
    else return 0;
  }
  return score;
}

/** Matching items, best first (score, then popularity, then title), at most `limit`. */
export function searchItems(items: readonly SearchItem[], query: string, limit = 20): SearchItem[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  return items
    .map((item) => ({ item, score: scoreItem(item, tokens, query) }))
    .filter((r) => r.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.item.popularity ?? 0) - (a.item.popularity ?? 0) ||
        a.item.title.localeCompare(b.item.title),
    )
    .slice(0, limit)
    .map((r) => r.item);
}

/**
 * The tools among `items` for the given slugs, in the order of `slugs`. Slugs that match no tool
 * (a removed tool still in someone's favourites) are dropped.
 */
export function toolsBySlug(items: readonly SearchItem[], slugs: readonly string[]): SearchItem[] {
  if (slugs.length === 0) return [];
  const tools = new Map(items.filter((i) => i.kind === 'tool').map((i) => [i.id, i]));
  return slugs.flatMap((slug) => tools.get(slug) ?? []);
}

export function toolToSearchItem(t: ToolIndexItem): SearchItem {
  return {
    kind: 'tool',
    id: t.slug,
    title: t.name,
    description: t.summary,
    href: `/tools/${t.slug}/`,
    keywords: t.keywords,
    icon: t.icon,
    group: t.categoryName,
    popularity: t.popularity,
  };
}

export interface ShortcutEventLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  target: { tagName?: string; isContentEditable?: boolean } | null;
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** ⌘K / Ctrl K anywhere, or `/` when not typing in a field. */
export function isSearchShortcut(e: ShortcutEventLike): boolean {
  if (e.altKey) return false;
  if (e.key.toLowerCase() === 'k') return e.metaKey || e.ctrlKey;
  if (e.key !== '/' || e.metaKey || e.ctrlKey) return false;
  const target = e.target;
  if (!target) return true;
  return !target.isContentEditable && !TYPING_TAGS.has((target.tagName ?? '').toUpperCase());
}
