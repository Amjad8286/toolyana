'use client';

import { Fragment, useSyncExternalStore } from 'react';
import { isStale, localIsoDate } from '@/lib/calculator/effective';
import { formatDate } from '@/lib/calculator/format';

const noSubscription = () => () => {};

/**
 * "Rates checked on 24 December 2026", with links to the official sources. Some time after that
 * check (45 days unless said otherwise), it says the rates may have changed: the date is the
 * visitor's, not the build's.
 */
export function SourceNote({
  checked,
  sources,
  what = 'Rates',
  staleAfterDays = 45,
}: {
  checked: string;
  sources: { label: string; href: string }[];
  /** What was checked: "Rates", "Prices". */
  what?: string;
  /** How old a check can be before the note says so: a building code changes less often. */
  staleAfterDays?: number;
}) {
  const today = useSyncExternalStore(
    noSubscription,
    () => localIsoDate(),
    () => null,
  );
  const stale = today !== null && isStale(checked, today, staleAfterDays);
  const age = staleAfterDays >= 365 ? 'a year' : `${staleAfterDays} days`;
  return (
    <div className="text-xs leading-5 text-fg-subtle">
      <p>
        {what} checked on <time dateTime={checked}>{formatDate(checked)}</time>.{' '}
        {sources.length > 0 && (
          <>
            {sources.length === 1 ? 'Source: ' : 'Sources: '}
            {sources.map((s, i) => (
              <Fragment key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-fg-muted underline decoration-line-strong/60 underline-offset-2 hover:text-fg hover:decoration-fg"
                >
                  {s.label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                {i < sources.length - 1 ? ', ' : '.'}
              </Fragment>
            ))}
          </>
        )}
      </p>
      {stale && (
        <p className="mt-1 font-medium text-on-warning-soft">
          That check is over {age} old: {what.toLowerCase()} may have changed since.
        </p>
      )}
    </div>
  );
}
