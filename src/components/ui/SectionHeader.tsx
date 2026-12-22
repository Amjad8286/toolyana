import type { ReactNode } from 'react';

/** A section's `h2`, an optional line under it, and an optional action (usually a "View all" link). */
export function SectionHeader({
  title,
  description,
  action,
  id,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 max-w-2xl">
        <h2 id={id} className="text-2xl leading-tight font-bold tracking-tight text-fg">
          {title}
        </h2>
        {description && <p className="mt-1.5 text-fg-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
