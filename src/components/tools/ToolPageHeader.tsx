import { BadgeCheck, Gift, MapPin, ShieldCheck } from 'lucide-react';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { FavouriteButton } from '@/components/personal/FavouriteButton';
import { ShareButton } from '@/components/tools/ShareButton';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDate } from '@/data/posts';
import { regionLabel } from '@/data/regions';
import type { Tool } from '@/data/types';

/**
 * The top of a tool page: icon, the page's `h1`, the one-line summary, what the visitor can rely
 * on (runs in the browser, free, where it applies, when it was last reviewed), save and share.
 */
export function ToolPageHeader({ tool }: { tool: Tool }) {
  // Worldwide tools carry no region badge, as on tool cards; country-specific ones say where.
  const region = tool.region && tool.region !== 'Global' ? tool.region : undefined;
  return (
    <PageHeader
      icon={<ToolIcon name={tool.icon} size="lg" />}
      title={tool.h1}
      description={tool.summary}
      meta={
        <ul className="flex flex-wrap gap-2">
          <li>
            <Badge tone="success" icon={<ShieldCheck />}>
              Runs in your browser
            </Badge>
          </li>
          <li>
            <Badge tone="accent" icon={<Gift />}>
              Free
            </Badge>
          </li>
          {region && (
            <li>
              <Badge icon={<MapPin />}>{regionLabel(region)}</Badge>
            </li>
          )}
          <li>
            <Badge icon={<BadgeCheck />}>
              Reviewed <time dateTime={tool.updated}>{formatDate(tool.updated)}</time>
            </Badge>
          </li>
        </ul>
      }
      actions={
        <>
          <FavouriteButton slug={tool.slug} name={tool.h1} variant="button" />
          <ShareButton title={tool.h1} path={`/tools/${tool.slug}/`} />
        </>
      }
    />
  );
}
