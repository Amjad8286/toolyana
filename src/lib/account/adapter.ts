import type { Session } from './types';

/**
 * What the account screens need from an auth provider. Preview mode uses `previewAdapter`
 * (sample data in this browser); a real provider later implements this interface in one file and
 * AccountProvider switches to it.
 */
export interface AuthAdapter {
  /** The signed-in session or null. Returns the same object until the session changes. */
  getSession(): Session | null;
  /** Calls `listener` after every session change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Rejects with an Error whose message can be shown to the person. */
  signIn(input: { email: string; password: string }): Promise<Session>;
  signUp(input: { name: string; email: string; password: string }): Promise<Session>;
  signOut(): Promise<void>;
}
