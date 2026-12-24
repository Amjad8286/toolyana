/**
 * Undo and redo for a tool's settings, as pure steps. Each step keeps the settings from before
 * a change. A run of changes to the same settings close together, such as one slider drag or
 * a few arrow-key presses, is one step.
 */

/** Changes to the same settings less than this far apart are one step. */
export const MERGE_MS = 700;

/** Steps kept to undo; older ones are forgotten. */
export const HISTORY_LIMIT = 100;

export interface History<T> {
  /** Oldest first: the last one is what Undo goes back to. */
  past: T[];
  /** What Redo goes forward to, the last one first. */
  future: T[];
  /** The step still open to more of the same change, and when it last changed. */
  open: { key: string; at: number } | null;
}

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [], open: null });

/** Which settings differ between two, by name, in a fixed order: "brightness,contrast". */
export function changeKey<T extends object>(before: T, after: T): string {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys]
    .filter((k) => !Object.is(before[k as keyof T], after[k as keyof T]))
    .sort()
    .join(',');
}

/** Notes a change of `key` made at `at` ms, from `before`. Anything to redo is forgotten. */
export function record<T>(history: History<T>, before: T, key: string, at: number): History<T> {
  const { open } = history;
  if (open && open.key === key && at - open.at < MERGE_MS) {
    return { past: history.past, future: [], open: { key, at } };
  }
  return {
    past: [...history.past, before].slice(-HISTORY_LIMIT),
    future: [],
    open: { key, at },
  };
}

/** The settings to go back to from `current`, and the history after it; null at the start. */
export function undo<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
  const value = history.past.at(-1);
  if (value === undefined) return null;
  return {
    value,
    history: { past: history.past.slice(0, -1), future: [...history.future, current], open: null },
  };
}

/** The settings Undo left, to go forward to again; null when there are none. */
export function redo<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
  const value = history.future.at(-1);
  if (value === undefined) return null;
  return {
    value,
    history: { past: [...history.past, current], future: history.future.slice(0, -1), open: null },
  };
}
