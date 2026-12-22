import { describe, expect, it } from 'vitest';
import type { ToolIndexItem } from '@/data/types';
import {
  DEFAULT_DIRECTORY_STATE as D,
  filterAndSort,
  parseDirectoryState,
  serializeDirectoryState,
  toolCountLabel,
} from './logic';

const base = {
  summary: '',
  categoryName: '',
  icon: 'calculator',
  keywords: [],
  tier: 'free',
  isNew: false,
} as const;
const items: ToolIndexItem[] = [
  {
    ...base,
    keywords: [],
    slug: 'tips',
    name: 'No Tax on Tips Calculator',
    category: 'finance',
    region: 'US',
    added: '2026-12-14',
    popularity: 30,
  },
  {
    ...base,
    keywords: [],
    slug: 'pay',
    name: '8th Pay Commission Calculator',
    category: 'finance',
    region: 'IN',
    added: '2026-12-10',
    popularity: 20,
  },
  {
    ...base,
    keywords: [],
    slug: 'resize',
    name: 'Image Resizer',
    category: 'image',
    region: 'Global',
    added: '2026-12-20',
    popularity: 10,
  },
];
const ids = (s: Partial<typeof D>, fav: string[] = []) =>
  filterAndSort(items, { ...D, ...s }, fav).map((i) => i.slug);

describe('filterAndSort', () => {
  it('lists everything by popularity by default', () =>
    expect(ids({})).toEqual(['tips', 'pay', 'resize']));
  it('filters by category', () => expect(ids({ category: 'image' })).toEqual(['resize']));
  it('includes worldwide tools in a region', () =>
    expect(ids({ region: 'US' })).toEqual(['tips', 'resize']));
  it('keeps only favourites when asked', () =>
    expect(ids({ favouritesOnly: true }, ['resize'])).toEqual(['resize']));
  it('sorts A to Z and newest first', () => {
    expect(ids({ sort: 'az' })).toEqual(['pay', 'resize', 'tips']);
    expect(ids({ sort: 'newest' })).toEqual(['resize', 'tips', 'pay']);
  });
  it('searches with relevance order', () => {
    expect(ids({ q: 'calculator' })).toEqual(['tips', 'pay']);
    expect(ids({ q: 'image' })).toEqual(['resize']);
  });
});

describe('directory URL state', () => {
  it('reads valid params', () => {
    expect(
      parseDirectoryState('?q=tax&category=finance&region=IN&sort=az&fav=1', ['finance', 'image']),
    ).toEqual({
      q: 'tax',
      category: 'finance',
      region: 'IN',
      sort: 'az',
      favouritesOnly: true,
    });
  });
  it('falls back to defaults for unknown values', () => {
    expect(parseDirectoryState('?category=nope&region=xx&sort=foo&fav=yes', ['finance'])).toEqual(
      D,
    );
  });
  it('omits defaults when writing', () => {
    expect(serializeDirectoryState(D)).toBe('');
    expect(serializeDirectoryState({ ...D, q: 'image resizer', sort: 'newest' })).toBe(
      '?q=image+resizer&sort=newest',
    );
  });
});

describe('toolCountLabel', () => {
  it('pluralises', () => {
    expect(toolCountLabel(1)).toBe('1 tool');
    expect(toolCountLabel(3)).toBe('3 tools');
  });
});
