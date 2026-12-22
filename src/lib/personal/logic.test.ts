import { describe, expect, it } from 'vitest';
import { keepKnown, parseSlugList, pushRecent, toggleFavourite } from './logic';

describe('parseSlugList', () => {
  it('returns [] for missing, invalid or non-array JSON', () => {
    expect(parseSlugList(null, 8)).toEqual([]);
    expect(parseSlugList('not json', 8)).toEqual([]);
    expect(parseSlugList('{"a":1}', 8)).toEqual([]);
  });

  it('keeps unique non-empty strings in order, up to the limit', () => {
    expect(parseSlugList('["a", 3, "b", "a", "", null, "c"]', 2)).toEqual(['a', 'b']);
  });
});

describe('pushRecent', () => {
  it('moves the slug to the front without duplicates', () => {
    expect(pushRecent(['a', 'b', 'c'], 'b')).toEqual(['b', 'a', 'c']);
  });

  it('caps the list', () => {
    expect(pushRecent(['a', 'b'], 'c', 2)).toEqual(['c', 'a']);
  });
});

describe('toggleFavourite', () => {
  it('adds new favourites to the front', () => {
    expect(toggleFavourite(['a'], 'b')).toEqual(['b', 'a']);
  });

  it('removes an existing favourite', () => {
    expect(toggleFavourite(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('drops the oldest when full', () => {
    expect(toggleFavourite(['a', 'b'], 'c', 2)).toEqual(['c', 'a']);
  });
});

describe('keepKnown', () => {
  it('drops slugs that are no longer in the registry', () => {
    expect(keepKnown(['old', 'a'], new Set(['a']))).toEqual(['a']);
  });
});
