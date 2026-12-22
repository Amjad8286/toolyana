/** Window event the search host listens for, so any component can open search without a context. */
export const OPEN_SEARCH_EVENT = 'toolyana:open-search';

export interface OpenSearchDetail {
  query: string;
}

/** Opens the search palette, optionally with text already typed. Client-only. */
export function openSearch(query = ''): void {
  window.dispatchEvent(new CustomEvent<OpenSearchDetail>(OPEN_SEARCH_EVENT, { detail: { query } }));
}
