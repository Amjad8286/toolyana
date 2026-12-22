/** Pure list rules for favourites and recently used tools (stored as JSON arrays of slugs). */

export const RECENT_LIMIT = 8;
export const FAVOURITES_LIMIT = 50;

/**
 * Reads a stored list defensively: unique, non-empty strings in their stored order, at most
 * `limit` of them. Missing, corrupted or non-array data gives an empty list.
 */
export function parseSlugList(raw: string | null, limit: number): string[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: string[] = [];
  for (const value of data) {
    if (out.length >= limit) break;
    if (typeof value === 'string' && value !== '' && !out.includes(value)) out.push(value);
  }
  return out;
}

/** Puts `slug` first (moving it if already listed) and keeps the newest `limit`. */
export function pushRecent(list: readonly string[], slug: string, limit = RECENT_LIMIT): string[] {
  return [slug, ...list.filter((s) => s !== slug)].slice(0, limit);
}

/** Removes `slug` if saved, otherwise saves it first; when full, the oldest drops off. */
export function toggleFavourite(
  list: readonly string[],
  slug: string,
  limit = FAVOURITES_LIMIT,
): string[] {
  return list.includes(slug) ? list.filter((s) => s !== slug) : [slug, ...list].slice(0, limit);
}

/** Drops slugs of tools that no longer exist (renamed or removed). */
export function keepKnown(list: readonly string[], known: ReadonlySet<string>): string[] {
  return list.filter((s) => known.has(s));
}
