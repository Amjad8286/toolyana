import { X } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import type { PdfFacts } from '@/lib/pdf/open';
import { eachOnce, formatPages, isWhole } from '@/lib/pdf/ranges';
import type { PageSource } from './PagePicture';
import { PagesField, PagesGrid, pagesIn } from './PagesPicker';
import { PAGES, count } from './words';

/** Chooses pages of one file, by typing or by clicking them. */
export function PagesDialog({
  name,
  source,
  sizes,
  pages,
  label,
  hint,
  once = false,
  onSave,
  onClose,
}: {
  name: string;
  source: PageSource;
  sizes: PdfFacts['sizes'];
  /** The pages now, from 0; null for all of them. */
  pages: readonly number[] | null;
  label: string;
  hint: string;
  /** Take a page once however often it is typed, in the order of the file. */
  once?: boolean;
  onSave: (pages: number[] | null) => void;
  /** It has closed. Take it off the page. */
  onClose: () => void;
}) {
  const titleId = useId();
  const [open, setOpen] = useState(true);
  const [text, setText] = useState(() => formatPages(pages ?? sizes.map((_, page) => page)));
  const { pages: typed, error } = pagesIn(text, sizes.length);
  const chosen = once ? eachOnce(typed) : typed;
  const ready = !error && chosen.length > 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      variant="center"
      className="max-h-[calc(100dvh-2rem)] flex-col open:flex sm:w-[min(calc(100%-3rem),46rem)]"
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0">
          <h2 id={titleId} className="font-display text-lg font-semibold text-fg">
            Choose pages
          </h2>
          <p className="truncate text-sm text-fg-muted">
            {name} · {count(sizes.length, PAGES)}
          </p>
        </div>
        <IconButton label="Close" onClick={() => setOpen(false)} className="-mr-2">
          <X />
        </IconButton>
      </div>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          onSave(isWhole(chosen, sizes.length) ? null : chosen);
          setOpen(false);
        }}
      >
        <div className="border-b border-line px-5 pb-4">
          <PagesField
            label={label}
            text={text}
            onText={setText}
            pageCount={sizes.length}
            hint={hint}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-2 px-5 py-4">
          <PagesGrid
            label={`Pages of ${name}`}
            text={text}
            onText={setText}
            source={source}
            sizes={sizes}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
          <p className="text-sm text-fg-muted tabular-nums">
            {ready
              ? `${count(chosen.length, PAGES)} of ${sizes.length.toLocaleString('en-US')}`
              : error
                ? 'Check the list of pages.'
                : 'Choose at least one page.'}
          </p>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready}>
              Use {ready ? count(chosen.length, PAGES) : 'pages'}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
