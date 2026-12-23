'use client';

import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/States';
import { useHydrated } from '@/lib/personal/store';
import { useAccount } from './AccountProvider';
import { UserMenu } from './UserMenu';

/**
 * The header's account control in preview builds: "Sign in", or the user menu once signed in.
 * The session lives in this browser, so a placeholder holds the space until hydration.
 */
export function AccountSlot() {
  const { session } = useAccount();
  const hydrated = useHydrated();
  if (!hydrated) return <Skeleton className="h-9 w-20 pointer-coarse:h-11" />;
  if (session) return <UserMenu session={session} />;
  return (
    <ButtonLink href="/signin/" variant="outline" size="sm">
      Sign in
    </ButtonLink>
  );
}
