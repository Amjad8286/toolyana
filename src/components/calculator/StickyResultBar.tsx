'use client';

import { ArrowDown } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';

// The bar's own height: the result counts as on screen only once it clears the bar.
const BAR_CLEARANCE = '0px 0px -88px 0px';

/**
 * On a phone, the headline answer in a slim bar at the bottom of the screen while the result card
 * is still further down the page, so it is in view as the visitor types. It slides away once the
 * card comes up, and stays away above it. Solid, not glass; hidden from wide screens and print.
 */
export function StickyResultBar({
  targetId,
  label,
  value,
  action = 'See details',
}: {
  /** The result card's id. */
  targetId: string;
  label: string;
  value: ReactNode;
  /** What the button that goes to the card says. */
  action?: string;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        // Below the screen: show. On screen, or scrolled past (above): hide. A hidden hub panel
        // has no box at all (top 0), so its bar stays hidden too.
        setShown(!entry.isIntersecting && entry.boundingClientRect.top > 0);
      },
      { rootMargin: BAR_CLEARANCE },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  function seeDetails() {
    const target = document.getElementById(targetId);
    if (!target) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    target.focus({ preventScroll: true });
  }

  return (
    <div
      data-sticky-actions
      inert={!shown}
      className={cx(
        // No margin: the tools space their parts out, and that would lift the bar off the edge.
        'fixed inset-x-0 bottom-0 z-30 mb-0 border-t border-line bg-surface px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] transition-[translate,visibility] duration-200 ease-out motion-reduce:transition-none lg:hidden print:hidden',
        shown ? 'visible translate-y-0' : 'invisible translate-y-full',
      )}
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-fg-muted">{label}</p>
          <p className="truncate font-display text-xl leading-7 font-extrabold text-fg tabular-nums">
            {value}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={seeDetails}>
          {action}
          <ArrowDown aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
