// Preview mode only (NEXT_PUBLIC_ACCOUNTS_MODE=preview): a pretend account kept in this browser's
// localStorage so the account screens can be tried. Any email signs in on the Free plan; passwords
// are never checked or stored, and nothing is sent anywhere.
import type { AuthAdapter } from './adapter';
import { PLAN_ORDER } from './plans';
import type { Session } from './types';

export const PREVIEW_SESSION_KEY = 'toolyana:preview-session';

const EMAIL = /^[^\s@]+@[^\s@]+$/;

/** "jane.doe@example.com" → "Jane Doe": the name shown when someone signs in without one. */
function nameFromEmail(email: string): string {
  const words = (email.split('@')[0] ?? '').split(/[._+-]+/).filter(Boolean);
  if (words.length === 0) return 'Preview user';
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** The sample session for a sign-in or sign-up. Throws if `email` is not an email address. */
export function previewSessionFor(input: { name?: string; email: string }, now: Date): Session {
  const email = input.email.trim();
  if (!EMAIL.test(email)) throw new Error('Enter an email address, like name@example.com.');
  return {
    user: { id: 'preview-user', name: input.name?.trim() || nameFromEmail(email), email },
    planId: 'free',
    createdAt: now.toISOString(),
  };
}

const isText = (v: unknown): v is string => typeof v === 'string';

/** A stored session, or null for anything missing, malformed or from an unknown plan. */
export function parsePreviewSession(raw: string | null): Session | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { user, planId, createdAt } = value as Record<string, unknown>;
  if (typeof user !== 'object' || user === null) return null;
  const { id, name, email } = user as Record<string, unknown>;
  if (!isText(id) || !isText(name) || !isText(email) || !isText(createdAt)) return null;
  if (!PLAN_ORDER.includes(planId as Session['planId'])) return null;
  return { user: { id, name, email }, planId: planId as Session['planId'], createdAt };
}

// The rest runs in the browser only.

const listeners = new Set<() => void>();
// Used when storage is blocked, so a preview sign-in still lasts for this visit.
let memoryRaw: string | null = null;
let cachedRaw: string | null = null;
let cachedSession: Session | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(PREVIEW_SESSION_KEY);
  } catch {
    return memoryRaw;
  }
}

function writeRaw(raw: string | null): void {
  memoryRaw = raw;
  try {
    if (raw === null) window.localStorage.removeItem(PREVIEW_SESSION_KEY);
    else window.localStorage.setItem(PREVIEW_SESSION_KEY, raw);
  } catch {
    // Storage blocked: memoryRaw keeps the session for this visit.
  }
  listeners.forEach((l) => l());
}

function save(session: Session): Session {
  writeRaw(JSON.stringify(session));
  return session;
}

export const previewAdapter: AuthAdapter = {
  getSession() {
    // Same stored string, same object: useSyncExternalStore needs a stable snapshot.
    const raw = readRaw();
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedSession = parsePreviewSession(raw);
    }
    return cachedSession;
  },
  subscribe(listener) {
    listeners.add(listener);
    // Another tab signed in or out (or cleared storage: key is null).
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREVIEW_SESSION_KEY || e.key === null) listener();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  },
  async signIn({ email }) {
    return save(previewSessionFor({ email }, new Date()));
  },
  async signUp({ name, email }) {
    return save(previewSessionFor({ name, email }, new Date()));
  },
  async signOut() {
    writeRaw(null);
  },
};
