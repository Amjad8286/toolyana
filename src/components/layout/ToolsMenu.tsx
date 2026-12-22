'use client';

import { ChevronDown } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from '@/components/ui/cx';
import { usePathOpen } from '@/components/ui/usePathOpen';
import { navItemClass } from './NavLink';

/**
 * The header's "Tools" disclosure. The panel (server-rendered children) closes on a route
 * change, Esc (focus returns to the button), a click or focus outside, and a link click.
 */
export function ToolsMenu({ children }: { children: ReactNode }) {
  const { open, setOpen } = usePathOpen();
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, setOpen]);

  const inSection = pathname.startsWith('/tools') || pathname.startsWith('/category');

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(e) => {
        // Tabbing out of the menu closes it (a click on blank panel space has no relatedTarget).
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-active={inSection ? '' : undefined}
        onClick={() => setOpen(!open)}
        className={navItemClass}
      >
        Tools
        <ChevronDown
          aria-hidden="true"
          className={cx(
            'size-4 transition-transform duration-150 motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        onClick={(e) => {
          if ((e.target as Element).closest('a')) setOpen(false);
        }}
        className="absolute top-full left-0 z-50 mt-2 w-[min(46rem,calc(100vw-2rem))] animate-pop-in rounded-card border border-line bg-surface p-2 shadow-pop motion-reduce:animate-none"
      >
        {children}
      </div>
    </div>
  );
}
