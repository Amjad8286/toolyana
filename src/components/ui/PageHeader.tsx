import type { ReactNode } from 'react';

/** The top of a page: the page's only `h1`, with optional eyebrow, icon, description, meta and actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  icon,
  meta,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        {icon && <div className="shrink-0">{icon}</div>}
        <div className="min-w-0">
          {eyebrow && <p className="mb-2 text-sm font-semibold text-accent">{eyebrow}</p>}
          <h1 className="text-[2rem] leading-[1.15] font-extrabold tracking-[-0.02em] text-balance text-fg sm:text-[2.5rem]">
            {title}
          </h1>
          {description && (
            <div className="mt-3 max-w-2xl text-lg leading-relaxed text-fg-muted">
              {description}
            </div>
          )}
          {meta && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-fg-subtle">
              {meta}
            </div>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
