'use client';

import { ArrowRight, CreditCard, Receipt } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/States';
import { PLANS } from '@/lib/account/plans';
import { useAccount } from './AccountProvider';
import { PlanCard } from './PlanCard';

/** The current plan, a payment method placeholder and an empty billing history. */
export function AccountBilling() {
  const { session } = useAccount();
  if (!session) return null;

  return (
    <>
      <PageHeader title="Billing" />

      <section aria-labelledby="current-plan-heading" className="mt-10">
        <SectionHeader
          id="current-plan-heading"
          title="Current plan"
          action={
            <Link
              href="/pricing/"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
            >
              Compare plans
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          }
        />
        <div className="max-w-md">
          <PlanCard plan={PLANS[session.planId]} current />
        </div>
      </section>

      <section aria-labelledby="payment-heading" className="mt-12">
        <SectionHeader id="payment-heading" title="Payment method" />
        <Card className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <div
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-tile bg-surface-2 text-fg-muted"
          >
            <CreditCard className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-fg">No payment method</p>
            <p className="mt-1 text-sm text-fg-muted">
              You&apos;ll add one when you choose a paid plan.
            </p>
          </div>
          <Button variant="outline" disabled className="shrink-0">
            Add payment method
          </Button>
        </Card>
      </section>

      <section aria-labelledby="history-heading" className="mt-12">
        <SectionHeader id="history-heading" title="Billing history" />
        <EmptyState
          icon={<Receipt />}
          title="No invoices yet"
          description="Invoices for paid plans will appear here."
        />
      </section>
    </>
  );
}
