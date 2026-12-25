import { useId, type ReactNode } from 'react';
import { TextField } from '@/components/ui/fields';
import type { PdfFacts } from '@/lib/pdf/open';
import { formatPages, pagesOf, parseRanges, setPages } from '@/lib/pdf/ranges';
import { PageGrid } from './PageGrid';
import type { PageSource } from './PagePicture';

/** The pages a text stands for, from 0. Parts that can't be read are left out, and `error` says why. */
export function pagesIn(
  text: string,
  pageCount: number,
): { pages: number[]; error: string | null } {
  const { ranges, error } = parseRanges(text, pageCount);
  return { pages: pagesOf(ranges), error };
}

const every = (pageCount: number, test: (page: number) => boolean) =>
  formatPages(Array.from({ length: pageCount }, (_, i) => i).filter(test));

/** The field that lists pages, with the usual choices under it. */
export function PagesField({
  label,
  text,
  onText,
  pageCount,
  hint,
}: {
  label: string;
  text: string;
  onText: (text: string) => void;
  pageCount: number;
  hint?: ReactNode;
}) {
  const id = useId();
  const { error } = pagesIn(text, pageCount);
  const choices: [label: string, pages: string][] = [
    ['All', pageCount === 1 ? '1' : `1-${pageCount}`],
    ['None', ''],
  ];
  if (pageCount > 2) {
    choices.push(
      ['Odd', every(pageCount, (page) => page % 2 === 0)],
      ['Even', every(pageCount, (page) => page % 2 === 1)],
    );
  }
  return (
    <div>
      <TextField
        id={id}
        label={label}
        value={text}
        onChange={onText}
        error={error ?? undefined}
        hint={hint}
        placeholder="1-3, 5"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      <div
        role="group"
        aria-label={`${label}: quick choices`}
        className="mt-2 flex flex-wrap gap-1.5"
      >
        {choices.map(([name, value]) => (
          <button
            key={name}
            type="button"
            onClick={() => onText(value)}
            className="min-h-8 rounded-full border border-line-strong/50 bg-surface px-3 text-xs font-semibold text-fg transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none pointer-coarse:min-h-11 pointer-coarse:min-w-11"
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The same choice as pictures: what is picked here is written in the field, and the other way round. */
export function PagesGrid({
  label,
  text,
  onText,
  source,
  sizes,
  className,
}: {
  label: string;
  text: string;
  onText: (text: string) => void;
  source: PageSource;
  sizes: PdfFacts['sizes'];
  className?: string;
}) {
  const { pages } = pagesIn(text, sizes.length);
  const chosen = new Set(pages);
  return (
    <PageGrid
      source={source}
      sizes={sizes}
      label={label}
      isOn={(page) => chosen.has(page)}
      onPick={(picked, on) => onText(formatPages(setPages(pages, picked, on)))}
      className={className}
    />
  );
}
