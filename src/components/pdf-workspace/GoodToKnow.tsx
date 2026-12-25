import { Info } from 'lucide-react';
import type { PdfFacts } from '@/lib/pdf/open';
import { goodToKnow, type Target } from './pdf-files';
import { sizeNote } from './words';
import type { Item } from './workspace';

/** What to know before the new files are made. Nothing, if there is nothing to say. */
export function Notes({ notes }: { notes: readonly string[] }) {
  if (notes.length === 0) return null;
  return (
    <div className="flex gap-2.5 rounded-control bg-surface-2 px-3.5 py-3 text-sm leading-6">
      <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-on-accent-soft" />
      <div className="min-w-0">
        <p className="font-semibold text-fg">Good to know</p>
        <ul className="space-y-1.5 text-fg-muted">
          {notes.map((note) => (
            <li key={note} className="break-words">
              {note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** What the new files can't keep of the PDFs they're made from, and what those allow. */
export function GoodToKnow({
  items,
  target,
  keepsAll,
}: {
  items: readonly Item<PdfFacts, unknown>[];
  target: Target;
  /** Bookmarks and attached files are kept. */
  keepsAll?: boolean;
}) {
  const large = sizeNote(items.reduce((sum, { file }) => sum + file.size, 0));
  const notes = goodToKnow(
    items.flatMap(({ file, load }) =>
      load.status === 'ready' ? [{ name: file.name, facts: load.facts }] : [],
    ),
    target,
    { keepsAll },
  );
  return <Notes notes={large ? [...notes, large] : notes} />;
}
