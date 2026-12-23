'use client';

import { Check, Search, SearchX, Star, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { SelectField, TextField } from '@/components/ui/fields';
import { EmptyState } from '@/components/ui/States';
import { REGIONS } from '@/data/regions';
import type { CategorySlug, CategorySummary, Region, ToolIndexItem } from '@/data/types';
import {
  DEFAULT_DIRECTORY_STATE,
  SORT_OPTIONS,
  filterAndSort,
  parseDirectoryState,
  serializeDirectoryState,
  toolCountLabel,
  type DirectoryState,
} from '@/lib/directory/logic';
import { useFavourites } from '@/lib/personal/store';
import {
  discardPendingSearch,
  getSearch,
  getServerSearch,
  setSearch,
  subscribeSearch,
} from './search-param-store';
import { ToolCard } from './ToolCard';

const REGION_OPTIONS: { value: Region | 'all'; label: string }[] = [
  { value: 'all', label: 'All regions' },
  ...REGIONS,
];

function Chip({
  id,
  pressed,
  onClick,
  icon,
  children,
}: {
  id?: string;
  pressed: boolean;
  onClick: () => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      id={id}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong/40 bg-surface px-3.5 text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-pressed:border-accent/50 aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft motion-reduce:transition-none pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0"
    >
      {/* A visible mark besides the colour, so the state never rests on colour alone. */}
      {icon ?? (pressed && <Check aria-hidden="true" />)}
      {children}
    </button>
  );
}

/**
 * Search, filter and sort a list of tools. Every tool is rendered on the server (the default
 * view); filters run in the browser and live in the URL (`?q=&category=&region=&sort=&fav=1`).
 * On a category page the category is fixed by the path and left out of the URL.
 */
export function ToolDirectory({
  items,
  categories,
  lockedCategory,
}: {
  items: ToolIndexItem[];
  categories: CategorySummary[];
  lockedCategory?: CategorySlug;
}) {
  const search = useSyncExternalStore(subscribeSearch, getSearch, getServerSearch);
  const favourites = useFavourites();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => discardPendingSearch, []);

  const state = useMemo(() => {
    const parsed = parseDirectoryState(
      search,
      categories.map((c) => c.slug),
    );
    return lockedCategory ? { ...parsed, category: lockedCategory } : parsed;
  }, [search, categories, lockedCategory]);

  const results = useMemo(
    () => filterAndSort(items, state, favourites),
    [items, state, favourites],
  );

  const update = (patch: Partial<DirectoryState>) => {
    const next = { ...state, ...patch };
    setSearch(serializeDirectoryState(lockedCategory ? { ...next, category: 'all' } : next));
  };

  const filtering =
    state.q.trim() !== '' ||
    (!lockedCategory && state.category !== 'all') ||
    state.region !== 'all' ||
    state.favouritesOnly;

  const clearFilters = () => {
    update({
      q: DEFAULT_DIRECTORY_STATE.q,
      category: DEFAULT_DIRECTORY_STATE.category,
      region: DEFAULT_DIRECTORY_STATE.region,
      favouritesOnly: false,
    });
    // The control that was clicked may disappear with the empty state; keep focus on the page.
    searchRef.current?.focus();
  };

  const locked = categories.find((c) => c.slug === lockedCategory);
  const query = state.q.trim();
  const noFavourites = state.favouritesOnly && favourites.length === 0;

  return (
    <div>
      <div className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_22rem]">
          <TextField
            ref={searchRef}
            id="directory-search"
            label="Search"
            type="search"
            icon={<Search />}
            placeholder={
              locked
                ? `Search ${locked.shortName.toLowerCase()} tools`
                : 'Search tools, e.g. “resize”'
            }
            value={state.q}
            onChange={(q) => update({ q })}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && state.q) {
                e.preventDefault();
                update({ q: '' });
              }
            }}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              id="directory-region"
              label="Region"
              value={state.region}
              onChange={(region) => update({ region })}
              options={REGION_OPTIONS}
            />
            <SelectField
              id="directory-sort"
              label="Sort by"
              value={state.sort}
              onChange={(sort) => update({ sort })}
              options={SORT_OPTIONS}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!lockedCategory && (
            <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
              <Chip pressed={state.category === 'all'} onClick={() => update({ category: 'all' })}>
                All
              </Chip>
              {categories.map((c) => (
                <Chip
                  key={c.slug}
                  pressed={state.category === c.slug}
                  onClick={() => update({ category: state.category === c.slug ? 'all' : c.slug })}
                >
                  {c.shortName}
                </Chip>
              ))}
            </div>
          )}
          <Chip
            id="directory-favourites"
            pressed={state.favouritesOnly}
            onClick={() => update({ favouritesOnly: !state.favouritesOnly })}
            icon={
              <Star
                aria-hidden="true"
                className={cx(state.favouritesOnly && 'fill-spark text-spark-strong')}
              />
            }
          >
            Favourites
          </Chip>
        </div>
      </div>

      <div className="mt-6 mb-4 flex min-h-9 flex-wrap items-center justify-between gap-3 pointer-coarse:min-h-11">
        <p aria-live="polite" className="text-sm text-fg-muted">
          {results.length === items.length
            ? toolCountLabel(items.length)
            : `${results.length} of ${toolCountLabel(items.length)}`}
        </p>
        {/* With no results the empty state offers the same button; one is enough. */}
        {filtering && results.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      <h2 className="sr-only">Results</h2>
      {results.length > 0 ? (
        // With the Favourites filter on, un-starring drops the card (see FavouriteButton).
        <ul
          data-star-list="directory-favourites"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {results.map((t) => (
            <li key={t.slug}>
              <ToolCard tool={t} showFavourite />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={noFavourites ? <Star /> : <SearchX />}
          title={noFavourites ? 'No favourites yet' : 'No tools match'}
          description={
            noFavourites
              ? 'Tap the star on any tool to keep it here. Favourites are saved in this browser only.'
              : query
                ? `Nothing matches “${query}” with these filters. Try fewer words or clear the filters.`
                : 'No tools match these filters. Try clearing them.'
          }
          actions={
            <>
              <Button onClick={clearFilters}>Clear filters</Button>
              {lockedCategory ? (
                <ButtonLink href="/tools/" variant="outline">
                  Browse all tools
                </ButtonLink>
              ) : (
                <ButtonLink href="/#categories" variant="outline">
                  Browse categories
                </ButtonLink>
              )}
              <ButtonLink href="/contact/" variant="ghost">
                Request a tool
              </ButtonLink>
            </>
          }
        />
      )}
    </div>
  );
}
