import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/components/ui/cx';

/**
 * Options side by side (tax regimes, fitment factors): one column each, one row per line. The
 * better column says so in words ("Better"), not only by its colour. Wider than the card, it
 * scrolls sideways inside its own box, never the page.
 */
export function CompareTable({
  caption,
  hideCaption = false,
  columns,
  rows,
  best,
  bestLabel = 'Better',
}: {
  caption: ReactNode;
  /** For screen readers only, when a heading right above says the same. */
  hideCaption?: boolean;
  columns: ReactNode[];
  rows: { label: ReactNode; values: ReactNode[]; strong?: boolean }[];
  /** The column to mark as better, if any. */
  best?: number;
  bestLabel?: string;
}) {
  return (
    <div className="relative -mx-1 overflow-x-auto px-1">
      <table className="w-full border-collapse text-sm">
        <caption
          className={cx(hideCaption ? 'sr-only' : 'mb-2 text-left text-sm font-semibold text-fg')}
        >
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-line-strong/50">
            <td className="py-2 pr-3" />
            {columns.map((column, i) => (
              <th
                key={i}
                scope="col"
                className="py-2 pl-3 text-right align-bottom font-semibold whitespace-nowrap text-fg"
              >
                {best === i && (
                  <span className="mb-1 block">
                    <Badge tone="success">{bestLabel}</Badge>
                  </span>
                )}
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className={cx('border-b border-line', row.strong && 'font-semibold')}>
              <th
                scope="row"
                className={cx(
                  'py-2 pr-3 text-left font-normal',
                  row.strong ? 'font-semibold text-fg' : 'text-fg-muted',
                )}
              >
                {row.label}
              </th>
              {row.values.map((value, i) => (
                <td
                  key={i}
                  className={cx(
                    'py-2 pl-3 text-right whitespace-nowrap tabular-nums',
                    best === i ? 'text-fg' : 'text-fg-muted',
                    row.strong && 'text-fg',
                  )}
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
