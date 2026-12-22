import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { SITE } from '@/config/site';

export interface Crumb {
  name: string;
  href: string;
}

export function breadcrumbSchema(items: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: SITE.url + c.href,
    })),
  };
}

export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-fg-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-fg-subtle" />}
            {i === items.length - 1 ? (
              <span aria-current="page" className="font-medium text-fg">
                {c.name}
              </span>
            ) : (
              <Link
                href={c.href}
                className="rounded-sm underline-offset-4 transition-colors duration-150 hover:text-fg hover:underline motion-reduce:transition-none"
              >
                {c.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
