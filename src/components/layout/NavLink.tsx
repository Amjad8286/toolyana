'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export const navItemClass =
  'inline-flex h-10 items-center gap-1 rounded-control px-3 text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-[current=page]:text-fg data-active:text-fg aria-expanded:bg-surface-2 aria-expanded:text-fg motion-reduce:transition-none';

/** "/blog/" → "/blog", so paths compare the same with or without the trailing slash. */
export const trimPath = (path: string) => path.replace(/\/+$/, '') || '/';

/**
 * A header link: `aria-current="page"` on its own page, and the active look anywhere in its
 * section (a blog post highlights "Blog").
 */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = trimPath(usePathname());
  const target = trimPath(href);
  const inSection = path === target || path.startsWith(`${target}/`);
  return (
    <Link
      href={href}
      aria-current={path === target ? 'page' : undefined}
      data-active={inSection ? '' : undefined}
      className={navItemClass}
    >
      {children}
    </Link>
  );
}
