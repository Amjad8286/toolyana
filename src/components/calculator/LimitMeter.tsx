import type { ReactNode } from 'react';

/**
 * How much of a limit is used: the words first ("$8,000 of $25,000"), then a thin bar that draws
 * the same thing (what counts, what an income phase-out took, what's left). The bar is a picture
 * of the words, hidden from screen readers, so nothing depends on seeing it or telling its colours
 * apart. Changes slide over 200 ms (none with reduced motion).
 */
export function LimitMeter({
  label,
  value,
  used,
  lost = 0,
  limit,
  note,
}: {
  label: ReactNode;
  /** The figures in words: "$8,000 of $25,000", or "Not claimable". */
  value: ReactNode;
  /** What counts, in any unit shared with `lost` and `limit`. */
  used: number;
  /** Taken by the income phase-out. */
  lost?: number;
  /** The whole limit; no bar when it is zero. */
  limit: number;
  /** Small print under the meter. */
  note?: ReactNode;
}) {
  const rest = Math.max(0, limit - used - lost);
  const segment =
    'h-full basis-0 transition-[flex-grow] duration-200 ease-out motion-reduce:transition-none';
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="min-w-0 text-fg-muted">{label}</span>
        <span className="ml-auto text-right font-medium text-fg tabular-nums">{value}</span>
      </div>
      {limit > 0 && (
        <div
          aria-hidden="true"
          className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-line"
        >
          <span className={`${segment} bg-accent`} style={{ flexGrow: Math.max(0, used) }} />
          <span className={`${segment} bg-spark-strong`} style={{ flexGrow: Math.max(0, lost) }} />
          <span className={segment} style={{ flexGrow: rest }} />
        </div>
      )}
      {note && <p className="mt-1.5 text-xs leading-5 text-fg-subtle">{note}</p>}
    </div>
  );
}
