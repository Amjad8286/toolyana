'use client';

import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { cx } from '@/components/ui/cx';
import type { SuiteItem } from '@/data/calculators';
import { HubOpener, hubPath, isPlainClick } from './CalculatorLink';
import { CALCULATORS } from './registry';
import { CalculatorHeadings } from './Shell';

// `?tool=<slug>` as a store: the hub writes it with pushState, so Back and Forward step through
// the calculators visited, and reads it again on popstate.
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener('popstate', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('popstate', onChange);
  };
}
const getRequested = () => new URLSearchParams(window.location.search).get('tool');
// The HTML is built for /calculators/ with no query string: the first calculator.
const getServerRequested = () => null;

/**
 * Every calculator in one workspace: a rail grouped by country and field on wide screens, a
 * scrolling row of chips on narrower ones. Switching happens in place. A calculator stays mounted
 * once opened (hidden while another shows), so its inputs are still there on the way back. The
 * links are real links: opened in a new tab, or without JavaScript, they load the same view.
 */
export function CalculatorHub({
  items,
  groups,
}: {
  items: SuiteItem[];
  groups: readonly string[];
}) {
  const requested = useSyncExternalStore(subscribe, getRequested, getServerRequested);
  const active = items.find((i) => i.slug === requested) ?? items[0]!;

  const [opened, setOpened] = useState<string[]>([active.slug]);
  if (!opened.includes(active.slug)) setOpened([...opened, active.slug]);

  const chips = useRef<HTMLUListElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const focusNext = useRef(false);

  // Keep the active chip in view in the chip row (without moving the page).
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !chip) return;
    const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
  }, [active.slug]);

  // The page's inline script hid the workspace if its HTML showed another calculator than the
  // address asks for (hub-script.ts). Show it once the right one is in place.
  useEffect(() => {
    const wanted = getRequested();
    if (wanted === active.slug || !items.some((i) => i.slug === wanted)) {
      delete document.documentElement.dataset.hubPending;
    }
  }, [active.slug, items]);

  // After a click, move focus to the calculator's heading, as a page change would, and bring the
  // workspace's top into view if it had scrolled away.
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    const heading = document.getElementById(`hub-${active.slug}`);
    heading?.focus({ preventScroll: true });
    const top = workspace.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) workspace.current?.scrollIntoView({ block: 'start' });
  }, [active.slug]);

  // Opens a calculator in place: from the rail, the chips, or a link inside a calculator.
  function open(slug: string) {
    if (slug === active.slug || !items.some((i) => i.slug === slug)) return;
    window.history.pushState(null, '', hubPath(slug));
    focusNext.current = true;
    for (const listener of listeners) listener();
  }

  const link = (item: SuiteItem) => ({
    href: hubPath(item.slug),
    'aria-current': item.slug === active.slug ? ('page' as const) : undefined,
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (!isPlainClick(e)) return;
      e.preventDefault();
      open(item.slug);
    },
  });

  return (
    <div className="xl:grid xl:grid-cols-[13.5rem_minmax(0,1fr)] xl:gap-8">
      <nav aria-label="Calculators" className="xl:sticky xl:top-20 xl:self-start">
        {/* Narrow screens: one scrolling row of chips. */}
        <ul
          ref={chips}
          className="relative -mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 xl:hidden [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => (
            <li key={item.slug} className="shrink-0">
              <a
                {...link(item)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold whitespace-nowrap text-fg transition-colors duration-150 hover:bg-surface-2 aria-[current=page]:border-accent aria-[current=page]:bg-accent-soft aria-[current=page]:text-on-accent-soft motion-reduce:transition-none"
              >
                {item.short}
              </a>
            </li>
          ))}
        </ul>
        {/* Wide screens: the rail, grouped. */}
        <div className="hidden space-y-5 xl:block">
          {groups.map((group) => {
            const inGroup = items.filter((i) => i.group === group);
            if (inGroup.length === 0) return null;
            return (
              <div key={group}>
                <p className="px-3 pb-1.5 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
                  {group}
                </p>
                <ul className="space-y-0.5">
                  {inGroup.map((item) => (
                    <li key={item.slug}>
                      <a
                        {...link(item)}
                        className="group flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-on-accent-soft motion-reduce:transition-none"
                      >
                        <ToolIcon name={item.icon} size="sm" />
                        <span className="min-w-0">{item.name}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </nav>

      <div ref={workspace} data-hub-workspace className="mt-6 min-w-0 scroll-mt-20 xl:mt-0">
        <HubOpener value={open}>
          {items
            .filter((item) => opened.includes(item.slug))
            .map((item) => {
              const Calculator = CALCULATORS[item.slug];
              const shown = item.slug === active.slug;
              return (
                <section key={item.slug} hidden={!shown} aria-labelledby={`hub-${item.slug}`}>
                  <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                    <div className="min-w-0">
                      <h2
                        id={`hub-${item.slug}`}
                        tabIndex={-1}
                        className="text-2xl font-bold tracking-tight text-fg outline-none"
                      >
                        {item.name}
                      </h2>
                      <p className="mt-1 max-w-2xl text-fg-muted">{item.summary}</p>
                    </div>
                    <Link
                      href={`/tools/${item.slug}/`}
                      className={cx(
                        'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline',
                      )}
                    >
                      Open on its own page
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </Link>
                  </div>
                  {Calculator && (
                    <CalculatorHeadings level={3}>
                      <Calculator />
                    </CalculatorHeadings>
                  )}
                </section>
              );
            })}
        </HubOpener>
      </div>
    </div>
  );
}
