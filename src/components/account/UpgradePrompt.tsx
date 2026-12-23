import { ArrowRight, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';

/**
 * Where a limit or a Pro feature stops someone: what Pro adds, and a link to /pricing/.
 * `compact` is one row, for panels and cards.
 */
export function UpgradePrompt({
  title,
  children,
  compact,
}: {
  title: string;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cx(
        'flex rounded-card border border-accent/30 bg-accent-soft',
        compact
          ? 'flex-wrap items-center gap-3 p-4'
          : 'flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6',
      )}
    >
      <div
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-tile bg-surface text-accent shadow-card"
      >
        <Sparkles className="size-5" />
      </div>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold text-fg">{title}</p>
        <div className="mt-0.5 text-sm text-fg-muted">{children}</div>
      </div>
      <ButtonLink href="/pricing/" size={compact ? 'sm' : 'md'} className="shrink-0">
        See plans
        <ArrowRight aria-hidden="true" />
      </ButtonLink>
    </div>
  );
}
