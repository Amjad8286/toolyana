'use client';

import { LogIn } from 'lucide-react';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { useHydrated } from '@/lib/personal/store';
import { useAccount } from './AccountProvider';

/**
 * Account pages show their content to a signed-in visitor only; anyone else gets a way to sign
 * in. The session is in this browser, so the server HTML holds placeholders.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { session } = useAccount();
  const hydrated = useHydrated();

  if (!hydrated) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-48" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <PageHeader title="Your account" />
        <div className="mt-8">
          <EmptyState
            icon={<LogIn />}
            title="Sign in to see your account"
            description="Your dashboard, settings and billing appear here once you're signed in."
            actions={
              <>
                <ButtonLink href="/signin/">Sign in</ButtonLink>
                <ButtonLink href="/signup/" variant="outline">
                  Create an account
                </ButtonLink>
              </>
            }
          />
        </div>
      </>
    );
  }

  return <>{children}</>;
}
