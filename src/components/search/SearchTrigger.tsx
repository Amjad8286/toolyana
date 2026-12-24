'use client';

import { Search } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { cx } from '@/components/ui/cx';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd } from '@/components/ui/Kbd';
import { openSearch } from './open-search';

const noSubscribe = () => () => {};
const KEYS = 'Meta+K Control+K /';

/** "⌘K" on Apple devices, "Ctrl K" elsewhere; null until hydrated (the server can't know). */
function useShortcutLabel(): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => (/Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'),
    () => null,
  );
}

/** Opens the search palette: a field-style button (header, hero) or an icon button (mobile). */
export function SearchTrigger({
  variant,
  className,
}: {
  variant: 'field' | 'icon' | 'hero';
  className?: string;
}) {
  const shortcut = useShortcutLabel();
  const open = () => openSearch();

  if (variant === 'icon') {
    return (
      <IconButton
        label="Search tools"
        aria-haspopup="dialog"
        aria-keyshortcuts={KEYS}
        onClick={open}
        className={className}
      >
        <Search aria-hidden="true" />
      </IconButton>
    );
  }

  const hero = variant === 'hero';
  return (
    // Named by its visible words (WCAG 2.5.3); aria-keyshortcuts announces the shortcut.
    <button
      type="button"
      aria-haspopup="dialog"
      aria-keyshortcuts={KEYS}
      onClick={open}
      className={cx(
        'flex w-full items-center gap-3 border text-left text-fg-subtle transition-colors duration-150 motion-reduce:transition-none',
        hero
          ? 'h-14 rounded-card border-line-strong/40 bg-surface px-4 text-base shadow-lift hover:border-accent/60'
          : 'h-10 rounded-control border-line bg-surface-2 px-3 text-sm hover:border-line-strong/60 hover:bg-surface pointer-coarse:h-11',
        className,
      )}
    >
      <Search
        aria-hidden="true"
        className={cx('shrink-0', hero ? 'size-5 text-accent' : 'size-4')}
      />
      <span className="min-w-0 flex-1 truncate">
        {hero ? 'Search tools, e.g. “resize image”' : 'Search tools…'}
      </span>
      {shortcut && (
        <span aria-hidden="true" className="hidden sm:inline-flex pointer-coarse:hidden">
          <Kbd>{shortcut}</Kbd>
        </span>
      )}
    </button>
  );
}
