import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  decodeState,
  encodeState,
  LINK_CLEARED_EVENT,
  type Schema,
} from '@/lib/calculator/hash-state';

function subscribeHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener('popstate', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
  };
}
const getHash = () => window.location.hash;
// The HTML is built with the example, so the server never sees a hash.
const getServerHash = () => '';

export interface CalculatorState<S> {
  state: S;
  /** Changes some inputs. */
  update: (patch: Partial<S> | ((current: S) => Partial<S>)) => void;
  /** True until the visitor changes something: the inputs are the example. */
  isExample: boolean;
  /** Inputs from a shared link that weren't valid: they kept the example's values. */
  rejected: string[];
  /** Back to the example. Returns nothing; `undoReset` brings the inputs back for a while. */
  reset: () => void;
  undoReset: (() => void) | null;
  /** Forget the inputs before the reset (the undo offer has timed out). */
  clearUndo: () => void;
  /** The URL hash for "Copy link": inputs only, never free text. */
  shareHash: () => string;
}

/**
 * A calculator's inputs, starting from a filled-in example. A link made with "Copy link" carries
 * the inputs in its hash: they are read once the page is in the browser, checked field by field,
 * and the hash then leaves the address bar, so the figures don't linger in it, in bookmarks or
 * in history.
 */
export function useCalculatorState<S extends object>({
  id,
  example,
  schema,
}: {
  /** The calculator's id in links (`c=gst`). */
  id: string;
  example: S;
  schema: Schema<S>;
}): CalculatorState<S> {
  const [state, setState] = useState<S>(example);
  const [isExample, setIsExample] = useState(true);
  const [rejected, setRejected] = useState<string[]>([]);
  const [beforeReset, setBeforeReset] = useState<{ state: S; isExample: boolean } | null>(null);

  // Reading a shared link: when the hash this component last saw changes, decode it once.
  const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash);
  const [seenHash, setSeenHash] = useState('');
  const [linksApplied, setLinksApplied] = useState(0);
  if (hash !== seenHash) {
    setSeenHash(hash);
    const decoded = decodeState(hash, id, schema, example);
    if (decoded) {
      setState(decoded.state);
      setIsExample(false);
      setRejected(decoded.rejected);
      setBeforeReset(null);
      setLinksApplied((n) => n + 1);
    }
  }

  // Then take the hash out of the address bar (the inputs are on screen now), and say so:
  // analytics waits for this before it loads.
  useEffect(() => {
    if (linksApplied === 0) return;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    window.dispatchEvent(new Event(LINK_CLEARED_EVENT));
  }, [linksApplied]);

  const update = useCallback((patch: Partial<S> | ((current: S) => Partial<S>)) => {
    setState((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }));
    setIsExample(false);
    setRejected([]);
    setBeforeReset(null);
  }, []);

  const reset = () => {
    setBeforeReset({ state, isExample });
    setState(example);
    setIsExample(true);
    setRejected([]);
  };

  const undoReset = beforeReset
    ? () => {
        setState(beforeReset.state);
        setIsExample(beforeReset.isExample);
        setBeforeReset(null);
      }
    : null;

  return {
    state,
    update,
    isExample,
    rejected,
    reset,
    undoReset,
    clearUndo: () => setBeforeReset(null),
    shareHash: () => encodeState(id, schema, state),
  };
}
