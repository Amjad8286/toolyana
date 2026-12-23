'use client';

import { CreditCard, LayoutDashboard, Settings } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { trimPath } from '@/components/layout/NavLink';

const LINKS = [
  { href: '/account/', label: 'Overview', icon: LayoutDashboard },
  { href: '/account/settings/', label: 'Settings', icon: Settings },
  { href: '/account/billing/', label: 'Billing', icon: CreditCard },
];

/** The account section's own links: a row on small screens, a side list from 1024px. */
export function AccountNav() {
  const path = trimPath(usePathname());
  return (
    <nav aria-label="Account">
      <ul className="flex flex-wrap gap-1 lg:flex-col">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === trimPath(href) ? 'page' : undefined}
              className="flex h-10 items-center gap-2.5 rounded-control px-3 text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-[current=page]:bg-accent-soft aria-[current=page]:text-on-accent-soft motion-reduce:transition-none pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0"
            >
              <Icon aria-hidden="true" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
