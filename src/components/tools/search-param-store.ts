/**
 * The page's query string as an external store, for UI state that lives in the URL. Client-only
 * (it reads `window`), so it has no 'use client' of its own: only client components import it.
 *
 * A write updates subscribers at once from memory and reaches the address bar a moment later
 * through `history.replaceState` (which Next.js keeps in sync with its router). Typing stays
 * instant, and Safari's cap on replaceState calls (it throws past ~100 in 30 s) cannot break the
 * page: the value stays in memory and the URL catches up on the next write that succeeds.
 */

export const URL_WRITE_DELAY_MS = 250;

const listeners = new Set<() => void>();
let pending: { path: string; search: string } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function getSearch(): string {
  return pending?.path === window.location.pathname ? pending.search : window.location.search;
}

/** The server renders the default view (every tool) so the full list is in the HTML. */
export function getServerSearch(): string {
  return '';
}

export function subscribeSearch(onChange: () => void): () => void {
  const onPopState = () => {
    pending = null;
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener('popstate', onPopState);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('popstate', onPopState);
  };
}

function commit() {
  timer = undefined;
  if (!pending) return;
  if (pending.path !== window.location.pathname) {
    pending = null; // the visitor has moved to another page
    return;
  }
  try {
    window.history.replaceState(null, '', pending.path + pending.search + window.location.hash);
    pending = null;
  } catch {
    // Kept in memory; the next successful write brings the URL up to date.
  }
}

/** Sets the query string (`''` or `?…`) for the current page. */
export function setSearch(search: string): void {
  pending = { path: window.location.pathname, search };
  for (const listener of listeners) listener();
  clearTimeout(timer);
  timer = setTimeout(commit, URL_WRITE_DELAY_MS);
}

/** Drops a write that has not reached the URL yet (the page is going away). */
export function discardPendingSearch(): void {
  clearTimeout(timer);
  timer = undefined;
  pending = null;
}
