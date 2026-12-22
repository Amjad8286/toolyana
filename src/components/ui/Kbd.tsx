import type { ReactNode } from 'react';
import { cx } from './cx';

/** A keyboard key hint, e.g. <Kbd>/</Kbd> or <Kbd>Esc</Kbd>. */
export function Kbd({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <kbd
      className={cx(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-surface-2 px-1.5 font-sans text-xs font-medium text-fg-muted',
        className,
      )}
    >
      {children}
    </kbd>
  );
}
