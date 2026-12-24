import { useSyncExternalStore } from 'react';
import { changeKey, emptyHistory, record, redo, undo, type History } from './history';

/** Each scope's history, by "tool|scope", for the page's life: it outlasts a trip to the results. */
const histories = new Map<string, History<unknown>>();
const listeners = new Set<() => void>();
const EMPTY = emptyHistory<unknown>();

function write(key: string, history: History<unknown>) {
  histories.set(key, history);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Undo and redo for one set of settings: a tool's shared settings, or one image's own. `note`
 * each change as it is made; `undo` and `redo` return the settings to put back, or null.
 */
export function useHistory<S extends object>(key: string) {
  const history = useSyncExternalStore(
    subscribe,
    () => histories.get(key) ?? EMPTY,
    () => EMPTY,
  );
  // Read again at the time of use: several changes can come between two renders.
  const latest = () => (histories.get(key) ?? EMPTY) as History<S>;
  return {
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    note(before: S, after: S) {
      const what = changeKey(before, after);
      if (what) write(key, record(latest(), before, what, performance.now()));
    },
    undo(current: S): S | null {
      const step = undo(latest(), current);
      if (!step) return null;
      write(key, step.history);
      return step.value;
    },
    redo(current: S): S | null {
      const step = redo(latest(), current);
      if (!step) return null;
      write(key, step.history);
      return step.value;
    },
  };
}
