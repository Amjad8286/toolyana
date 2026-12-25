import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { CalcHeading } from '@/components/calculator/Shell';
import { Badge } from '@/components/ui/Badge';

/** The card that holds the finished code and its buttons, in the place of a calculator's result. */
export function CodePanel({
  id,
  title,
  isExample,
  children,
}: {
  /** The phone's bar at the bottom scrolls here. */
  id: string;
  title: string;
  isExample: boolean;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="space-y-4 rounded-card border border-line bg-surface p-5 shadow-card outline-none sm:p-6"
    >
      <div className="flex min-h-6 flex-wrap items-center gap-2">
        <CalcHeading id={headingId} className="font-sans text-sm font-semibold text-fg-muted">
          {title}
        </CalcHeading>
        {isExample && <Badge tone="accent">Example</Badge>}
      </div>
      {children}
    </section>
  );
}

/** Takes the code's place while something is missing, and says what. */
export function CodeMissing({ lines }: { lines: readonly string[] }) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 rounded-control border border-dashed border-line-strong/40 p-5 text-center text-sm leading-6 text-pretty text-fg-muted">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

/** Things to know about a finished code. */
export function CodeNotes({ notes }: { notes: readonly string[] }) {
  return notes.map((note) => (
    <p key={note} className="flex gap-2 text-sm leading-6 text-fg-muted">
      <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent" />
      <span>{note}</span>
    </p>
  ));
}
