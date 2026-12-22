// Client-only: favourites and recently used tools, kept in this browser's localStorage. Nothing is
// sent anywhere. Server renders (and the first client render) see empty lists, so the HTML never
// depends on a visitor's data and hydration never mismatches.
import { useSyncExternalStore } from 'react';
import {
  FAVOURITES_LIMIT,
  parseSlugList,
  pushRecent,
  RECENT_LIMIT,
  toggleFavourite,
} from './logic';

export const FAVOURITES_KEY = 'toolyana:favourites';
export const RECENT_KEY = 'toolyana:recent';

const EMPTY: readonly string[] = Object.freeze([]);
const serverSnapshot = () => EMPTY;

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked (privacy settings): behave as empty
  }
}

function createListStore(key: string, limit: number) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedList: readonly string[] = EMPTY;

  // Same raw string, same array: useSyncExternalStore needs a stable snapshot.
  const getSnapshot = (): readonly string[] => {
    const raw = readRaw(key);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedList = Object.freeze(parseSlugList(raw, limit));
    }
    return cachedList;
  };

  const subscribe = (onChange: () => void) => {
    listeners.add(onChange);
    // Another tab changed the list (or cleared storage: key is null).
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) onChange();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener('storage', onStorage);
    };
  };

  const update = (next: (list: readonly string[]) => string[]) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(next(getSnapshot())));
    } catch {
      // Blocked or full storage: the change is ignored.
    }
    listeners.forEach((l) => l());
  };

  return { getSnapshot, subscribe, update };
}

const favourites = createListStore(FAVOURITES_KEY, FAVOURITES_LIMIT);
const recent = createListStore(RECENT_KEY, RECENT_LIMIT);

/** Saved tool slugs, newest first. May include slugs of removed tools: filter through the index. */
export function useFavourites(): readonly string[] {
  return useSyncExternalStore(favourites.subscribe, favourites.getSnapshot, serverSnapshot);
}

/** Recently opened tool slugs, newest first. Filter through the index like favourites. */
export function useRecent(): readonly string[] {
  return useSyncExternalStore(recent.subscribe, recent.getSnapshot, serverSnapshot);
}

const noSubscribe = () => () => {};

/** False on the server and during hydration, true after: for UI that only exists client-side. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

export function toggleFavouriteSlug(slug: string): void {
  favourites.update((list) => toggleFavourite(list, slug, FAVOURITES_LIMIT));
}

export function recordRecent(slug: string): void {
  recent.update((list) => pushRecent(list, slug, RECENT_LIMIT));
}
