import type { ReactNode } from 'react';

/**
 * A section's `h2`, an optional line under it, and an optional action (usually a "View all" link).
 * `focusable` lets script move focus to the heading (tabindex -1, never a Tab stop), for when the
 * control that had focus nearby disappears.
 */
export function SectionHeader({
  title,
  description,
  action,
  id,
  focusable = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
  focusable?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-2xl min-w-0">
        <h2
          id={id}
          tabIndex={focusable ? -1 : undefined}
          className="text-2xl leading-tight font-bold tracking-tight text-fg"
        >
          {title}
        </h2>
        {description && <p className="mt-1.5 text-fg-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
