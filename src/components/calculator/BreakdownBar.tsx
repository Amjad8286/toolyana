import { cx } from '@/components/ui/cx';
import { formatPercent } from '@/lib/calculator/format';

export type BarTone = 'accent' | 'warm' | 'green' | 'slate' | 'soft';

// Each tone stands apart from its neighbours and from the card in light and dark, and every
// segment is also named, with its amount and share, in the list under the bar.
const TONES: Record<BarTone, string> = {
  accent: 'bg-accent',
  warm: 'bg-spark-strong',
  green: 'bg-on-success-soft',
  slate: 'bg-line-strong',
  soft: 'bg-accent/35',
};

export interface BarSegment {
  key: string;
  label: string;
  /** The size, in any unit: only the shares matter. */
  value: number;
  /** The amount as shown: "₹1,800". */
  display: string;
  tone: BarTone;
}

/**
 * A stacked bar of how a whole splits (price and tax, where a CTC goes), drawn in CSS. The bar is
 * a picture of the list under it, which names each part with its amount and share, so nothing
 * depends on telling colours apart. Changes slide over 200 ms (none with reduced motion).
 */
export function BreakdownBar({ label, segments }: { label: string; segments: BarSegment[] }) {
  const parts = segments.filter((s) => Number.isFinite(s.value) && s.value > 0);
  const total = parts.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return null;
  const share = (value: number) => {
    const pct = (value / total) * 100;
    return pct > 0 && pct < 1 ? '<1%' : formatPercent(Math.round(pct), 0);
  };
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-semibold text-fg">{label}</figcaption>
      <div aria-hidden="true" className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
        {parts.map((s) => (
          <span
            key={s.key}
            className={cx(
              'h-full min-w-1 basis-0 transition-[flex-grow] duration-200 ease-out motion-reduce:transition-none',
              TONES[s.tone],
            )}
            style={{ flexGrow: s.value }}
          />
        ))}
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {parts.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cx('size-2.5 shrink-0 rounded-full', TONES[s.tone])}
            />
            <span className="min-w-0 flex-1 text-fg-muted">{s.label}</span>
            <span className="font-medium text-fg tabular-nums">{s.display}</span>
            <span className="w-11 shrink-0 text-right text-fg-subtle tabular-nums">
              {share(s.value)}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
