import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { Card, stretchedLinkClass } from '@/components/ui/Card';
import { cx } from '@/components/ui/cx';
import type { CategorySummary } from '@/data/types';
import { toolCountLabel } from '@/lib/directory/logic';
import type { ToolCardData } from './ToolCard';

/**
 * A category with its count and a few of its tools. The name links to the category (stretched
 * over the card); each tool is its own link above that, so no link sits inside another.
 */
export function CategoryCard({
  category,
  tools,
}: {
  category: CategorySummary;
  tools: ToolCardData[];
}) {
  return (
    <Card as="article" interactive className="group flex h-full flex-col p-5">
      <div className="flex items-center gap-3">
        <ToolIcon name={category.icon} />
        <div className="min-w-0">
          <h3 className="leading-snug font-semibold text-fg">
            <Link
              href={`/category/${category.slug}/`}
              data-stretched=""
              className={cx(
                stretchedLinkClass,
                'transition-colors duration-150 group-hover:text-accent',
              )}
            >
              {category.name}
            </Link>
          </h3>
          <p className="text-sm text-fg-subtle">{toolCountLabel(category.count)}</p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted">{category.description}</p>
      {tools.length > 0 && (
        <ul className="mt-auto space-y-0.5 pt-4">
          {tools.map((t) => (
            <li key={t.slug} className="relative z-10 border-t border-line pt-0.5 first:pt-1">
              <Link
                href={`/tools/${t.slug}/`}
                className="-mx-2 flex min-h-10 items-center gap-2 rounded-control px-2 text-sm text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg motion-reduce:transition-none pointer-coarse:min-h-11"
              >
                <ChevronRight className="size-4 shrink-0 text-fg-subtle" />
                <span className="truncate">{t.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
