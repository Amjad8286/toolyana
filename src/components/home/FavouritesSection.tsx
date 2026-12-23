'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useToolLookup } from '@/components/search/useToolLookup';
import { ToolCard } from '@/components/tools/ToolCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useFavourites, useHydrated } from '@/lib/personal/store';

/**
 * The visitor's starred tools. Nothing renders on the server or until the browser has favourites
 * that match a tool, so first-time visitors never see an empty section.
 */
export function FavouritesSection() {
  const hydrated = useHydrated();
  const tools = useToolLookup(useFavourites());
  if (!hydrated || !tools || tools.length === 0) return null;

  return (
    <section aria-labelledby="favourites-heading" className="mt-16 sm:mt-20">
      <SectionHeader
        id="favourites-heading"
        title="Your favourites"
        description="Saved in this browser only."
        action={
          <Link
            href="/tools/?fav=1"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
          >
            Open in the directory
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      />
      {/* Un-starring drops the card; the last one takes the section with it (see FavouriteButton). */}
      <ul
        data-star-list="categories-heading"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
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
    </section>
  );
}
