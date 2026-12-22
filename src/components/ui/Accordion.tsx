import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

/** One question and answer, as `<details>`, so FAQ answers stay in the HTML and work without JS. */
export function AccordionItem({
  question,
  defaultOpen,
  children,
}: {
  question: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-card border border-line bg-surface shadow-card transition-colors duration-150 open:border-line-strong/40 motion-reduce:transition-none"
    >
      <summary className="flex min-h-11 list-none items-center justify-between gap-4 rounded-card px-5 py-4 font-semibold text-fg [&::-webkit-details-marker]:hidden">
        <span>{question}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-fg-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="px-5 pb-5 leading-7 text-fg-muted">{children}</div>
    </details>
  );
}
