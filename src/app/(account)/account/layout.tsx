import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { AccountNav } from '@/components/account/AccountNav';
import { SessionGate } from '@/components/account/SessionGate';
import { Container } from '@/components/ui/Container';
import { ACCOUNTS_ENABLED } from '@/config/site';

// A fallback for any page added here later: each account page also sets noindex itself.
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AccountLayout({ children }: { children: ReactNode }) {
  if (!ACCOUNTS_ENABLED) notFound();
  return (
    <Container className="py-10 sm:py-14">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12">
        <div className="lg:pt-1">
          <AccountNav />
        </div>
        <div className="min-w-0">
          <SessionGate>{children}</SessionGate>
        </div>
      </div>
    </Container>
  );
}
