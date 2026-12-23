'use client';

import { createContext, use, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { AuthAdapter } from '@/lib/account/adapter';
import { previewAdapter } from '@/lib/account/preview-adapter';
import type { Session } from '@/lib/account/types';

interface AccountContextValue {
  session: Session | null;
  adapter: AuthAdapter;
}

const AccountContext = createContext<AccountContextValue | null>(null);

// The one place that picks the auth provider: a real one replaces previewAdapter here.
const adapter: AuthAdapter = previewAdapter;
const noSession = () => null;

/**
 * Accounts preview only: the root layout renders it when ACCOUNTS_ENABLED. Gives account
 * components the session and the adapter; the server and the first client render see no session.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(adapter.subscribe, adapter.getSession, noSession);
  const value = useMemo(() => ({ session, adapter }), [session]);
  return <AccountContext value={value}>{children}</AccountContext>;
}

export function useAccount(): AccountContextValue {
  const value = use(AccountContext);
  if (!value) throw new Error('useAccount needs AccountProvider: accounts are off in this build.');
  return value;
}
