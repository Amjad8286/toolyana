import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { liveCategories, popularTools, tools } from '@/data/tools';
import { toolCountLabel } from '@/lib/directory/logic';

/** Contents of the header's Tools menu: live categories, popular tools, and the full list. */
export function ToolsMenuPanel() {
  return (
    <div className="grid gap-2 md:grid-cols-[1.35fr_1fr]">
      <div className="p-2">
        <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
          Categories
        </p>
        <ul className="space-y-1">
          {liveCategories().map((c) => (
            <li key={c.slug}>
              <Link
                href={`/category/${c.slug}/`}
                className="flex gap-3 rounded-control p-3 transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none"
              >
                <ToolIcon name={c.icon} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-baseline gap-x-2 font-semibold text-fg">
                    {c.name}
                    <span className="text-xs font-medium text-fg-subtle">
                      {toolCountLabel(c.count)}
                    </span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-sm text-fg-muted">
                    {c.description}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col rounded-control bg-surface-2 p-2">
        <p className="px-3 pt-2 pb-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
          Popular tools
        </p>
        <ul className="space-y-0.5">
          {popularTools(4).map((t) => (
            <li key={t.slug}>
              <Link
                href={`/tools/${t.slug}/`}
                className="flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:bg-surface motion-reduce:transition-none"
              >
                <ToolIcon name={t.icon} size="sm" />
                <span className="min-w-0">{t.h1}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/tools/"
          className="mt-auto flex items-center gap-1.5 rounded-control px-3 py-2.5 text-sm font-semibold text-accent hover:underline hover:underline-offset-4"
        >
          Browse all {toolCountLabel(tools.length)}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </div>
  );
}
