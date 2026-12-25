import { Check } from 'lucide-react';
import { CalcHeading } from '@/components/calculator/Shell';
import { Card } from '@/components/ui/Card';
import { cx } from '@/components/ui/cx';
import { PITCH_TABLE } from './logic';
import { angleText, factorText, slopeText } from './summary';

/**
 * 1 in 12 to 12 in 12 with their angles, slopes and factors. Each pitch is a button that fills in
 * the calculator; the one in use is ticked.
 */
export function PitchTable({
  current,
  onPick,
}: {
  /** The pitch the calculator shows, to 2 decimals, or null. */
  current: number | null;
  onPick: (pitch: number) => void;
}) {
  return (
    <Card as="section" aria-labelledby="roof-table-title" className="p-5 sm:p-6">
      <CalcHeading id="roof-table-title" className="text-lg font-bold text-fg">
        Common roof pitches
      </CalcHeading>
      <p className="mt-1 text-sm leading-6 text-pretty text-fg-muted">
        Tap a pitch to use it. Builders say “pitch” for the rise for every 12 of run. Older books
        divide the rise by the full span instead, so a 6 in 12 roof is a “1/4 pitch” there; this
        page always means rise over run.
      </p>
      <table className="mt-4 w-full text-left text-sm tabular-nums">
        <thead className="text-xs text-fg-muted">
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-2 font-semibold">
              Pitch
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              Angle
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              Slope
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-semibold">
              Factor
            </th>
          </tr>
        </thead>
        <tbody>
          {PITCH_TABLE.map((row) => {
            const inUse = current === row.pitch;
            return (
              <tr
                key={row.pitch}
                className={cx('border-b border-line last:border-0', inUse && 'bg-accent-soft/40')}
              >
                <th scope="row" className="py-0.5 pr-2 font-normal">
                  <button
                    type="button"
                    onClick={() => onPick(row.pitch)}
                    aria-current={inUse || undefined}
                    className={cx(
                      '-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 font-semibold whitespace-nowrap text-accent underline decoration-accent/40 underline-offset-2 transition-colors duration-150 hover:decoration-accent motion-reduce:transition-none',
                      inUse && 'text-fg no-underline',
                    )}
                  >
                    {inUse && <Check aria-hidden="true" className="size-4 stroke-[2.5]" />}
                    <span className="sr-only">Use </span>
                    {row.pitch} in 12
                    {inUse && <span className="sr-only"> (in use)</span>}
                  </button>
                </th>
                <td className="px-2 text-right">{angleText(row.angle)}</td>
                <td className="px-2 text-right">{slopeText(row.slopePercent)}</td>
                <td className="pl-2 text-right">{factorText(row.factor)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
