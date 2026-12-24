import { useSyncExternalStore } from 'react';
import { getSession, subscribe, type Session } from './store';

/** The tool's session, or null before the first file (and on the server). */
export function useSession(tool: string): Session | null {
  return useSyncExternalStore(
    subscribe,
    () => getSession(tool),
    () => null,
  );
}
