import Link from 'next/link';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { liveCategories } from '@/data/tools';
import { toolCountLabel } from '@/lib/directory/logic';

const LINKS = [
  { href: '/tools/', label: 'All tools' },
  { href: '/calculators/', label: 'Calculators' },
  { href: '/blog/', label: 'Blog' },
  { href: '/about/', label: 'About' },
  { href: '/contact/', label: 'Contact' },
];

const rowClass =
  'flex min-h-11 items-center gap-3 rounded-control px-3 py-2 font-medium text-fg transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none';

/** Contents of the mobile drawer: categories with counts, site links and the theme choice. */
export function MobileNavPanel() {
  return (
    <nav aria-label="Site">
      <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
        Categories
      </p>
      <ul className="space-y-0.5">
        {liveCategories().map((c) => (
          <li key={c.slug}>
            <Link href={`/category/${c.slug}/`} className={rowClass}>
              <ToolIcon name={c.icon} size="sm" />
              <span className="min-w-0 flex-1">{c.name}</span>
              <span aria-hidden="true" className="text-sm font-normal text-fg-subtle">
                {c.count}
              </span>
              <span className="sr-only">{toolCountLabel(c.count)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <ul className="mt-4 space-y-0.5 border-t border-line pt-4">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={rowClass}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-line px-3 pt-5">
        <p className="mb-2 text-sm font-medium text-fg">Theme</p>
        <ThemeSwitcher />
      </div>
    </nav>
  );
}
