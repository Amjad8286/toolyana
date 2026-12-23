import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const tones: Record<AlertTone, { box: string; icon: LucideIcon }> = {
  info: { box: 'bg-accent-soft border-on-accent-soft/20 [&>svg]:text-on-accent-soft', icon: Info },
  success: {
    box: 'bg-success-soft border-on-success-soft/20 [&>svg]:text-on-success-soft',
    icon: CircleCheck,
  },
  warning: {
    box: 'bg-warning-soft border-on-warning-soft/25 [&>svg]:text-on-warning-soft',
    icon: TriangleAlert,
  },
  danger: {
    box: 'bg-danger-soft border-on-danger-soft/25 [&>svg]:text-on-danger-soft',
    icon: CircleAlert,
  },
};

/**
 * Disclaimers, tool notes and messages. Info and success are polite live regions; danger is for
 * errors and is an alert, so screen readers announce it when it appears.
 */
export function Alert({
  tone = 'info',
  title,
  className,
  children,
}: {
  tone?: AlertTone;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const { box, icon: Icon } = tones[tone];
  return (
    <div
      role={
        tone === 'danger' ? 'alert' : tone === 'info' || tone === 'success' ? 'status' : undefined
      }
      className={cx(
        'flex gap-3 rounded-control border px-4 py-3.5 text-sm leading-6',
        box,
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-semibold text-fg">{title}</p>}
        <div className="text-fg-muted">{children}</div>
      </div>
    </div>
  );
}
