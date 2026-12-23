import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { FavouriteButton } from '@/components/personal/FavouriteButton';
import { Badge } from '@/components/ui/Badge';
import { Card, stretchedLinkClass } from '@/components/ui/Card';
import { cx } from '@/components/ui/cx';
import { regionLabel } from '@/data/regions';
import type { ToolIndexItem } from '@/data/types';

export type ToolCardData = Pick<ToolIndexItem, 'slug' | 'name' | 'summary' | 'icon'> &
  Partial<Pick<ToolIndexItem, 'region' | 'isNew' | 'categoryName'>>;

/**
 * A tool in a grid or list. Used by server pages and the client directory alike, so it has no
 * 'use client' of its own. The title link covers the card; the favourite button sits above it.
 * `compact` is one row (icon, name, category) for side lists; long names wrap to two lines.
 */
export function ToolCard({
  tool,
  variant = 'default',
  showFavourite = false,
}: {
  tool: ToolCardData;
  variant?: 'default' | 'compact';
  showFavourite?: boolean;
}) {
  const title = (
    <Link
      href={`/tools/${tool.slug}/`}
      data-stretched=""
      className={cx(stretchedLinkClass, 'transition-colors duration-150 group-hover:text-accent')}
    >
      {tool.name}
    </Link>
  );
  const favourite = showFavourite && (
    <div className="relative z-10 shrink-0">
      <FavouriteButton slug={tool.slug} name={tool.name} />
    </div>
  );
  // Worldwide tools carry no badge; country-specific ones say where they apply.
  const region = tool.region === 'Global' ? undefined : tool.region;

  if (variant === 'compact') {
    return (
      <Card as="article" interactive className="group flex h-full items-center gap-3 p-3">
        <ToolIcon name={tool.icon} size="sm" />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-fg">{title}</h3>
          {/* The badge sits on the category line so the name keeps the card's full width. */}
          {(tool.categoryName || tool.isNew) && (
            <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-fg-subtle">
              {tool.categoryName && <span className="truncate">{tool.categoryName}</span>}
              {tool.isNew && <Badge tone="new">New</Badge>}
            </p>
          )}
        </div>
        {favourite}
      </Card>
    );
  }

  return (
    <Card as="article" interactive className="group flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <ToolIcon name={tool.icon} />
        {favourite && <div className="-mt-1 -mr-1">{favourite}</div>}
      </div>
      <h3 className="mt-4 text-base leading-snug font-semibold text-fg">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{tool.summary}</p>
      {(tool.isNew || region) && (
        <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
          {tool.isNew && <Badge tone="new">New</Badge>}
          {region && <Badge icon={<MapPin />}>{regionLabel(region)}</Badge>}
        </div>
      )}
    </Card>
  );
}
