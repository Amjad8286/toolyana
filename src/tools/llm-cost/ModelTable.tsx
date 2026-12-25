import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/components/ui/cx';
import type { CompareRow } from './logic';
import { count, preciseUsd, usd } from './summary';

type SortKey = 'cost' | 'name';
type Direction = 'ascending' | 'descending';

/**
 * Every model on the same work, cheapest first; the Model and cost headings sort the table. Models
 * the request doesn't fit stay at the bottom whatever the order, with the reason in words.
 */
export function ModelTable({
  rows,
  chosen,
  cheapest,
  ownCounts,
}: {
  rows: CompareRow[];
  /** The model the result is for: marked, so it can be found in the list. */
  chosen: string;
  cheapest: string | null;
  /** Each model has its own count of the text: say what it is, under the name. */
  ownCounts: boolean;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: Direction }>({
    key: 'cost',
    dir: 'ascending',
  });

  const compare = (a: CompareRow, b: CompareRow) =>
    sort.key === 'cost' ? a.perRequest - b.perRequest : a.model.name.localeCompare(b.model.name);
  const fitting = rows
    .filter((r) => r.fits)
    .sort((a, b) => (sort.dir === 'ascending' ? 1 : -1) * compare(a, b));
  const sorted = [...fitting, ...rows.filter((r) => !r.fits)];

  const toggle = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'ascending' ? 'descending' : 'ascending' }
        : { key, dir: 'ascending' },
    );

  const heading = (key: SortKey, label: string, align: 'left' | 'right') => {
    const active = sort.key === key;
    const Icon = !active ? ArrowUpDown : sort.dir === 'ascending' ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        aria-sort={active ? sort.dir : 'none'}
        className={cx('py-1 align-bottom', align === 'left' ? 'pr-3 text-left' : 'pl-3 text-right')}
      >
        <button
          type="button"
          onClick={() => toggle(key)}
          className={cx(
            'inline-flex min-h-11 items-center gap-1 rounded-control font-semibold whitespace-nowrap text-fg transition-colors duration-150 hover:text-accent motion-reduce:transition-none',
            align === 'right' && 'flex-row-reverse',
          )}
        >
          {label}
          <Icon aria-hidden="true" className={cx('size-4 shrink-0', !active && 'text-fg-subtle')} />
        </button>
      </th>
    );
  };

  return (
    <div>
      <div className="relative -mx-1 overflow-x-auto px-1">
        <table className="w-full border-collapse text-sm">
          <caption className="mb-1 text-left text-sm font-semibold text-fg">
            Every model on the same work
          </caption>
          <thead>
            <tr className="border-b border-line-strong/50">
              {heading('name', 'Model', 'left')}
              <th
                scope="col"
                className="py-1 pl-3 text-right align-bottom font-semibold whitespace-nowrap text-fg"
              >
                <span className="inline-flex min-h-11 items-center">A request</span>
              </th>
              {heading('cost', 'A month', 'right')}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const isChosen = row.model.id === chosen;
              const notes = [
                ownCounts ? `${count(row.inputTokens)} input tokens` : '',
                row.long ? 'long-prompt rates' : '',
                row.fits ? '' : 'too long for this model',
              ].filter(Boolean);
              return (
                <tr
                  key={row.model.id}
                  className={cx('border-b border-line', isChosen && 'bg-accent-soft/40')}
                >
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={cx('text-fg', isChosen && 'font-semibold')}>
                        {row.model.name}
                      </span>
                      {row.model.id === cheapest && <Badge tone="success">Cheapest</Badge>}
                      {isChosen && <Badge tone="accent">Chosen</Badge>}
                    </span>
                    {notes.length > 0 && (
                      <span className="block text-xs text-fg-subtle">{notes.join(' · ')}</span>
                    )}
                  </th>
                  <td className="py-2 pl-3 text-right whitespace-nowrap text-fg-muted tabular-nums">
                    {row.fits ? preciseUsd(row.perRequest) : '—'}
                  </td>
                  <td
                    className={cx(
                      'py-2 pl-3 text-right whitespace-nowrap tabular-nums',
                      row.fits ? 'font-medium text-fg' : 'text-fg-subtle',
                    )}
                  >
                    {row.fits ? usd(row.monthlyCents) : 'Too long'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-5 text-fg-subtle">
        Cheapest isn’t the same as best: models differ in quality, speed and limits, and a cheaper
        one may need longer prompts or more attempts. Try yours on each before you switch.
        {ownCounts &&
          ' Each model’s input is its own count of your text, so the same text can be more tokens on one than another.'}
      </p>
    </div>
  );
}
