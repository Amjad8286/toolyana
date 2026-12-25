'use client';

import Link from 'next/link';
import { createContext, use, type MouseEvent, type ReactNode } from 'react';

/** A calculator's place in the hub: `/calculators/?tool=<slug>`. */
export const hubPath = (slug: string) => `/calculators/?tool=${slug}`;

/**
 * Set by the hub around its calculators: opens another one in place, as its rail does. Outside
 * the hub there is none, and a link goes to the calculator's own page.
 */
export const HubOpener = createContext<((slug: string) => void) | null>(null);

/** A plain left click, which the page may handle itself. Others open a tab or a window. */
export const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

const linkClass = 'font-medium text-accent underline underline-offset-2 hover:no-underline';

/**
 * A link from one calculator to another, in a sentence. On a calculator's own page it goes to the
 * other page; in the hub it switches in place, so what was typed in each stays.
 */
export function CalculatorLink({ slug, children }: { slug: string; children: ReactNode }) {
  const open = use(HubOpener);
  if (!open) {
    return (
      <Link href={`/tools/${slug}/`} className={linkClass}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={hubPath(slug)}
      className={linkClass}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        open(slug);
      }}
    >
      {children}
    </a>
  );
}
