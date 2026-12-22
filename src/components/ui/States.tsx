import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';

interface StateProps {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

function StateBox({
  icon,
  title,
  description,
  actions,
  tone,
}: StateProps & { tone: 'neutral' | 'danger' }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-line-strong/40 px-6 py-12 text-center">
      {icon && (
        <div
          aria-hidden="true"
          className={cx(
            'mb-4 grid size-12 place-items-center rounded-tile [&_svg]:size-6',
            tone === 'danger' ? 'bg-danger-soft text-on-danger-soft' : 'bg-surface-2 text-fg-muted',
          )}
        >
          {icon}
        </div>
      )}
      <p className="font-display text-lg font-semibold text-fg">{title}</p>
      {description && <div className="mt-1.5 max-w-md text-fg-muted">{description}</div>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}

/** Nothing to show yet (no favourites, no search results), with a way forward. */
export function EmptyState(props: StateProps) {
  return <StateBox {...props} tone="neutral" />;
}

/** Something failed (the search index did not load). Announced to screen readers. */
export function ErrorState(props: StateProps) {
  return (
    <div role="alert">
      <StateBox {...props} tone="danger" />
    </div>
  );
}

/** A grey placeholder block that holds the space of content still loading. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        'animate-pulse rounded-control bg-surface-2 motion-reduce:animate-none',
        className,
      )}
    />
  );
}

/** A small spinner; `label` is read to screen readers ("Loading search"). */
export function Spinner({ label, className }: { label: string; className?: string }) {
  return (
    <span role="status" className={cx('inline-flex items-center text-fg-muted', className)}>
      <LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
