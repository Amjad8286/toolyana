import { describe, expect, it } from 'vitest';
import {
  isSearchShortcut,
  normalize,
  searchItems,
  tokenize,
  toolsBySlug,
  type SearchItem,
} from './logic';

const item = (o: Partial<SearchItem> & Pick<SearchItem, 'id' | 'title'>): SearchItem => ({
  kind: 'tool',
  description: '',
  href: `/tools/${o.id}/`,
  keywords: [],
  ...o,
});
const tips = item({
  id: 'tips',
  title: 'No Tax on Tips and Overtime Deduction Calculator',
  description: 'Estimate your new federal deduction for tips and overtime pay.',
  keywords: ['irs', 'tax', 'overtime'],
  group: 'Tax & Salary Calculators',
  popularity: 30,
});
const pay = item({
  id: 'pay',
  title: '8th Pay Commission Salary Calculator',
  description: 'Estimate your new basic pay, salary hike and arrears under the 8th CPC.',
  keywords: ['cpc', 'fitment factor', 'salary'],
  group: 'Tax & Salary Calculators',
  popularity: 20,
});
const resizer = item({
  id: 'resizer',
  title: 'Free Online Image Resizer',
  description: 'Resize and convert JPG, PNG and WebP images in your browser.',
  keywords: ['resize', 'photo', 'jpg', 'png', 'webp', 'compress'],
  group: 'Image Tools',
  popularity: 10,
});
const all = [tips, pay, resizer];
const ids = (q: string, items = all) => searchItems(items, q).map((i) => i.id);

describe('normalize and tokenize', () => {
  it('lowercases, strips accents and punctuation, and spells out &', () => {
    expect(normalize('  Résumé & CV!! ')).toBe('resume and cv');
  });

  it('splits words and ignores blanks', () => {
    expect(tokenize('IMAGE   resizer')).toEqual(['image', 'resizer']);
    expect(tokenize('   ')).toEqual([]);
  });
});

describe('searchItems', () => {
  it('returns nothing for a blank query', () => expect(ids('  ')).toEqual([]));
  it('matches title words by prefix', () => expect(ids('resiz')).toEqual(['resizer']));
  it('matches keywords', () => expect(ids('irs')).toEqual(['tips']));
  it('matches words inside multi-word keywords', () => expect(ids('factor')).toEqual(['pay']));
  it('handles messy input', () => expect(ids('  IMAGE  Résizer!! ')).toEqual(['resizer']));
  it('requires every word to match', () => expect(ids('image overtime')).toEqual([]));
  it('ranks title matches above description matches', () =>
    expect(ids('pay')).toEqual(['pay', 'tips']));
  it('breaks ties by popularity', () => expect(ids('calculator')).toEqual(['tips', 'pay']));
  it('puts an exact title first', () => {
    const exact = item({ id: 'exact', title: 'Image Resizer', popularity: 0 });
    const longer = item({ id: 'longer', title: 'Bulk Image Resizer Pro', popularity: 99 });
    expect(ids('image resizer', [longer, exact])).toEqual(['exact', 'longer']);
  });
  it('respects the limit', () => expect(searchItems(all, 'calculator', 1)).toHaveLength(1));
});

describe('isSearchShortcut', () => {
  const ev = (o: Partial<Parameters<typeof isSearchShortcut>[0]> = {}) => ({
    key: 'k',
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    target: { tagName: 'BODY' },
    ...o,
  });

  it('opens on Cmd+K and Ctrl+K, even inside fields', () => {
    expect(isSearchShortcut(ev({ metaKey: true }))).toBe(true);
    expect(isSearchShortcut(ev({ key: 'K', ctrlKey: true, target: { tagName: 'INPUT' } }))).toBe(
      true,
    );
  });

  it('opens on / outside text fields', () => expect(isSearchShortcut(ev({ key: '/' }))).toBe(true));

  it('ignores / while typing', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      expect(isSearchShortcut(ev({ key: '/', target: { tagName } }))).toBe(false);
    }
    expect(
      isSearchShortcut(ev({ key: '/', target: { tagName: 'DIV', isContentEditable: true } })),
    ).toBe(false);
  });

  it('ignores plain k and modified /', () => {
    expect(isSearchShortcut(ev())).toBe(false);
    expect(isSearchShortcut(ev({ key: '/', ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(ev({ key: 'k', metaKey: true, altKey: true }))).toBe(false);
  });
});

describe('toolsBySlug', () => {
  it('returns tools in the order asked, dropping unknown slugs and non-tools', () => {
    const category = item({ id: 'image', title: 'Image Tools', kind: 'category' });
    const items = [...all, category];
    expect(toolsBySlug(items, ['resizer', 'gone', 'tips', 'image']).map((i) => i.id)).toEqual([
      'resizer',
      'tips',
    ]);
  });
  it('is empty when nothing is asked for', () => expect(toolsBySlug(all, [])).toEqual([]));
});
