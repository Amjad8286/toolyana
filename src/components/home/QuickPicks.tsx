'use client';

import Link from 'next/link';
import { useId } from 'react';
import { useToolLookup } from '@/components/search/useToolLookup';
import { useRecent } from '@/lib/personal/store';

const MAX_PICKS = 4;

/**
 * The chip row under the hero search. Everyone first sees "Popular:" (it is in the server HTML);
 * once the browser knows recently opened tools it switches to "Jump back in:". The row has a fixed
 * height and scrolls sideways when the chips do not fit, so the switch never moves the page.
 */
export function QuickPicks({ popular }: { popular: { slug: string; name: string }[] }) {
  const labelId = useId();
  const recent = useToolLookup(useRecent());
  const jumpBack = (recent ?? []).slice(0, MAX_PICKS).map((t) => ({ slug: t.id, name: t.title }));
  const picks = jumpBack.length > 0 ? jumpBack : popular.slice(0, MAX_PICKS);

  return (
    // One group, centred while it fits; past that it scrolls sideways from the start (safe centre).
    <div className="mx-auto mt-5 flex h-12 max-w-4xl [scrollbar-width:none] items-center justify-center-safe gap-2 overflow-x-auto px-1 pointer-coarse:h-14 [&::-webkit-scrollbar]:hidden">
      <p id={labelId} className="shrink-0 pr-1 text-sm font-medium text-fg-subtle">
        {jumpBack.length > 0 ? 'Jump back in:' : 'Popular:'}
      </p>
      <ul aria-labelledby={labelId} className="flex shrink-0 gap-2 py-1">
        {picks.map((t) => (
          <li key={t.slug}>
            <Link
              href={`/tools/${t.slug}/`}
              className="inline-flex h-9 max-w-60 items-center rounded-full border border-line-strong/30 bg-surface px-3.5 text-sm font-medium text-fg-muted shadow-card transition-colors duration-150 hover:border-accent/50 hover:text-fg motion-reduce:transition-none sm:max-w-72 pointer-coarse:h-11"
            >
              <span className="truncate">{t.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
