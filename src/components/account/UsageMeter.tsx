import { CircleAlert, TriangleAlert } from 'lucide-react';
import { cx } from '@/components/ui/cx';
import { usageLevel, usagePercent, type UsageLevel } from '@/lib/account/entitlements';

const fill: Record<UsageLevel, string> = {
  ok: 'bg-primary',
  warning: 'bg-on-warning-soft',
  reached: 'bg-danger',
};

/**
 * A metered allowance: label, "17 of 20 used" and a bar. Near the limit (80%) and at it, a line of
 * text says so too, so the state never relies on colour alone. A limit of Infinity shows no bar.
 */
export function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const unlimited = limit === Infinity;
  const level = usageLevel(used, limit);
  const text = unlimited ? `${used} used, no limit` : `${used} of ${limit} used`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-fg">{label}</span>
        <span className="text-fg-muted tabular-nums">{text}</span>
      </div>
      {!unlimited && (
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          aria-valuetext={text}
          className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3"
        >
          <div
            className={cx('h-full rounded-full', fill[level])}
            style={{ width: `${usagePercent(used, limit)}%` }}
          />
        </div>
      )}
      {level !== 'ok' && (
        <p
          className={cx(
            'mt-2 flex items-center gap-1.5 text-sm font-medium [&_svg]:size-4 [&_svg]:shrink-0',
            level === 'reached' ? 'text-on-danger-soft' : 'text-on-warning-soft',
          )}
        >
          {level === 'reached' ? (
            <CircleAlert aria-hidden="true" />
          ) : (
            <TriangleAlert aria-hidden="true" />
          )}
          {level === 'reached' ? 'Limit reached' : 'Almost at the limit'}
        </p>
      )}
    </div>
  );
}
