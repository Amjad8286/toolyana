import { Check } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import type { PdfFacts } from '@/lib/pdf/open';
import { PagePicture, type PageSource } from './PagePicture';

/** Cells shown at first, and added by "Show more". The text field takes any page either way. */
const STEP = 400;

const n = (value: number) => value.toLocaleString('en-US');

/** Every page from one to the other, in either direction. */
const run = (a: number, b: number) =>
  Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => Math.min(a, b) + i);

/** How many cells the grid has in a row right now. */
function columnsOf(list: HTMLElement): number {
  const cells = Array.from(list.children) as HTMLElement[];
  const top = cells[0]?.offsetTop;
  const next = cells.findIndex((cell) => cell.offsetTop !== top);
  return next === -1 ? Math.max(1, cells.length) : next;
}

/**
 * The pages of a PDF as pictures to choose from: a list box, so it is one Tab stop. Arrow keys
 * move, Space chooses, and Shift with a click or Space goes on to there from the last page used.
 * Without `onPick` it only shows them.
 */
export function PageGrid({
  source,
  sizes,
  label,
  isOn,
  onPick,
  note,
  className,
}: {
  source: PageSource;
  sizes: PdfFacts['sizes'];
  label: string;
  isOn: (page: number) => boolean;
  /** Pages (from 0) to choose, or to leave out. */
  onPick?: (pages: number[], on: boolean) => void;
  /** A word beside the page's number, such as "PDF 2". */
  note?: (page: number) => string | null;
  className?: string;
}) {
  const choosing = onPick !== undefined;
  const [shown, setShown] = useState(STEP);
  const [active, setActive] = useState(0);
  /** Where a run with Shift starts from. */
  const anchor = useRef<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const count = Math.min(shown, sizes.length);
  const stop = Math.min(active, count - 1);

  const pick = (page: number, extend: boolean) => {
    const from = extend ? anchor.current : null;
    if (from === null) onPick?.([page], !isOn(page));
    // The run does what was last done: more pages in, or more out.
    else onPick?.(run(from, page), isOn(from));
    anchor.current = page;
    setActive(page);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      return pick(stop, event.shiftKey);
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      return onPick?.(run(0, sizes.length - 1), true);
    }
    const columns = columnsOf(event.currentTarget);
    const moves: Record<string, number> = {
      ArrowRight: stop + 1,
      ArrowLeft: stop - 1,
      ArrowDown: stop + columns,
      ArrowUp: stop - columns,
      Home: 0,
      End: count - 1,
    };
    const next = moves[event.key];
    if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (next < 0 || next >= count) return;
    setActive(next);
    (list.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className={className}>
      <ul
        ref={list}
        aria-label={label}
        role={choosing ? 'listbox' : undefined}
        aria-multiselectable={choosing ? true : undefined}
        onKeyDown={choosing ? onKeyDown : undefined}
        className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] sm:gap-3"
      >
        {sizes.slice(0, count).map((size, page) => {
          const on = isOn(page);
          const word = note?.(page) ?? null;
          return (
            <li
              key={page}
              role={choosing ? 'option' : undefined}
              aria-selected={choosing ? on : undefined}
              aria-posinset={choosing ? page + 1 : undefined}
              aria-setsize={choosing ? sizes.length : undefined}
              tabIndex={choosing ? (page === stop ? 0 : -1) : undefined}
              onClick={choosing ? (event: MouseEvent) => pick(page, event.shiftKey) : undefined}
              className={cx(
                'relative rounded-control border p-2 text-center transition-colors duration-150 motion-reduce:transition-none',
                on ? 'border-accent bg-accent-soft ring-1 ring-accent' : 'border-line bg-surface',
                choosing && 'cursor-pointer select-none',
                choosing && !on && 'hover:border-line-strong',
              )}
            >
              <PagePicture source={source} page={page} size={size} className="h-28 w-full" />
              <span className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1.5 text-xs leading-5 text-fg-muted tabular-nums">
                <span className={cx(on && 'font-semibold text-on-accent-soft')}>
                  <span className="sr-only">Page </span>
                  {n(page + 1)}
                </span>
                {word && <span className="truncate">{word}</span>}
              </span>
              {choosing && (
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute top-1 right-1 grid size-5 place-items-center rounded-full border-2 transition-colors duration-150 motion-reduce:transition-none',
                    on ? 'border-accent bg-accent text-surface' : 'border-line-strong bg-surface',
                  )}
                >
                  {on && <Check className="size-3 stroke-[3.5]" />}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {count < sizes.length && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-fg-muted">
          <span>
            Pages 1 to {n(count)} of {n(sizes.length)}
          </span>
          <Button size="sm" variant="outline" onClick={() => setShown(shown + STEP)}>
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
