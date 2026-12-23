import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cx } from '@/components/ui/cx';
import type { Plan } from '@/lib/account/types';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/** What the plan's button does: nothing for the current plan; Pro has no checkout yet. */
function PlanAction({ plan, current }: { plan: Plan; current?: boolean }) {
  if (current) {
    return (
      <Button variant="outline" block disabled>
        Your current plan
      </Button>
    );
  }
  if (plan.priceMonthly === 0) {
    return (
      <ButtonLink href="/tools/" variant="outline" block>
        Use the free tools
      </ButtonLink>
    );
  }
  return (
    <>
      <Button block disabled>
        Coming soon
      </Button>
      <p className="mt-2 text-center text-sm text-fg-subtle">Checkout opens when Pro launches.</p>
    </>
  );
}

/** One plan: name, tagline, price (or "Price to be announced"), features and its action. */
export function PlanCard({ plan, current }: { plan: Plan; current?: boolean }) {
  return (
    <Card
      as="article"
      className={cx('flex h-full flex-col p-6 sm:p-7', plan.highlighted && 'border-accent/60')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-fg">{plan.name}</h3>
        {current ? (
          <Badge tone="success">Current plan</Badge>
        ) : (
          plan.highlighted && <Badge tone="accent">Recommended</Badge>
        )}
      </div>
      <p className="mt-1 text-fg-muted">{plan.tagline}</p>
      {/* Both price lines are 40px tall, so feature lists line up across plans. */}
      <p className="mt-6 flex items-baseline gap-1.5">
        {plan.priceMonthly === null ? (
          <span className="font-display text-2xl leading-10 font-bold text-fg">
            Price to be announced
          </span>
        ) : (
          <>
            <span className="font-display text-4xl font-extrabold tracking-tight text-fg">
              {usd.format(plan.priceMonthly)}
            </span>
            <span className="text-fg-muted">a month</span>
          </>
        )}
      </p>
      <ul className="mt-6 flex-1 space-y-3">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-3 text-fg">
            <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-on-success-soft" />
            {f}
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <PlanAction plan={plan} current={current} />
      </div>
    </Card>
  );
}
