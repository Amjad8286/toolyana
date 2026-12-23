'use client';

import { ArrowRight, History, Star } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useToolLookup } from '@/components/search/useToolLookup';
import { ToolCard } from '@/components/tools/ToolCard';
import { ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { limitFor } from '@/lib/account/entitlements';
import { PLANS } from '@/lib/account/plans';
import type { Usage } from '@/lib/account/types';
import { useFavourites, useRecent } from '@/lib/personal/store';
import type { SearchItem } from '@/lib/search/logic';
import { useAccount } from './AccountProvider';
import { PlanCard } from './PlanCard';
import { UpgradePrompt } from './UpgradePrompt';
import { UsageMeter } from './UsageMeter';

// Sample numbers: nothing counts usage yet.
const SAMPLE_USAGE: Usage[] = [
  { metric: 'dailyExports', label: 'Exports today', used: 17 },
  { metric: 'batchFiles', label: 'Batch size', used: 1 },
];

const actionLinkClass =
  'inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent hover:underline';

function ToolList({
  id,
  title,
  description,
  tools,
  empty,
}: {
  id: string;
  title: string;
  description: string;
  tools: SearchItem[] | null;
  empty: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-12">
      <SectionHeader id={id} title={title} description={description} focusable />
      {tools === null ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : tools.length === 0 ? (
        empty
      ) : (
        // In Favourites, un-starring drops the card; the heading takes focus when none are left.
        <ul data-star-list={id} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tools.flatMap((t) =>
            t.icon
              ? [
                  <li key={t.id}>
                    <ToolCard
                      variant="compact"
                      showFavourite
                      tool={{
                        slug: t.id,
                        name: t.title,
                        summary: t.description,
                        icon: t.icon,
                        categoryName: t.group,
                      }}
                    />
                  </li>,
                ]
              : [],
          )}
        </ul>
      )}
    </section>
  );
}

/** "Member since December 23, 2026", or nothing if the stored date is not a date. */
function memberSince(createdAt: string): string | undefined {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return undefined;
  const day = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  return `Member since ${day}`;
}

/** The dashboard: sample usage against the plan's limits, the plan, favourites and recent tools. */
export function AccountOverview() {
  const { session } = useAccount();
  const favourites = useToolLookup(useFavourites());
  const recent = useToolLookup(useRecent());
  if (!session) return null;
  const { planId, user } = session;
  const pro = PLANS.pro.limits;

  return (
    <>
      <PageHeader title="Dashboard" description={`Signed in as ${user.email}`} />
      <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 xl:grid-cols-2">
        {/* Flex columns: each card fills the space under its header, so the two match in height. */}
        <section aria-labelledby="usage-heading" className="flex flex-col">
          <SectionHeader
            id="usage-heading"
            title="Usage today"
            description="Sample numbers for the preview."
          />
          <Card className="flex-1 space-y-6 p-6">
            {SAMPLE_USAGE.map((u) => (
              <UsageMeter
                key={u.metric}
                label={u.label}
                used={u.used}
                limit={limitFor(planId, u.metric)}
              />
            ))}
            {planId === 'free' && (
              <UpgradePrompt title="Need more room?" compact>
                Pro is planned with batches of up to {pro.batchFiles} files, files up to{' '}
                {pro.maxFileMb} MB and no ads.
              </UpgradePrompt>
            )}
          </Card>
        </section>
        <section aria-labelledby="plan-heading" className="flex flex-col">
          <SectionHeader
            id="plan-heading"
            title="Your plan"
            description={memberSince(session.createdAt)}
            action={
              <Link href="/pricing/" className={actionLinkClass}>
                Compare plans
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            }
          />
          <div className="flex-1">
            <PlanCard plan={PLANS[planId]} current />
          </div>
        </section>
      </div>
      <ToolList
        id="dashboard-favourites-heading"
        title="Favourites"
        description="Saved in this browser."
        tools={favourites}
        empty={
          <EmptyState
            icon={<Star />}
            title="No favourites yet"
            description="Star any tool to keep it here."
            actions={
              <ButtonLink href="/tools/" variant="outline">
                Browse tools
              </ButtonLink>
            }
          />
        }
      />
      <ToolList
        id="dashboard-recent-heading"
        title="Recently used"
        description="The tools you opened last, newest first."
        tools={recent}
        empty={
          <EmptyState
            icon={<History />}
            title="Nothing here yet"
            description="Tools you open will show up here."
          />
        }
      />
    </>
  );
}
