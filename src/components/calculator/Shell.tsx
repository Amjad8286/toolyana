'use client';

import { ChevronDown, Info } from 'lucide-react';
import { createContext, useContext, useId, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/components/ui/cx';

/**
 * The shared calculator shell: every calculator is laid out with these pieces, so they look and
 * behave as one product. Inputs on the left, the result on the right (sticky on wide screens);
 * on a phone, inputs first and then the result, with `StickyResultBar` showing the headline
 * until the result is on screen.
 */

/** A calculator's own headings: h2 on its page, h3 in the hub, under the calculator's name. */
const HeadingLevel = createContext<2 | 3>(2);

export function CalculatorHeadings({ level, children }: { level: 2 | 3; children: ReactNode }) {
  return <HeadingLevel value={level}>{children}</HeadingLevel>;
}

/** A calculator's own heading: h2 on its page, h3 in the hub. */
export function CalcHeading({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return useContext(HeadingLevel) === 2 ? (
    <h2 id={id} className={className}>
      {children}
    </h2>
  ) : (
    <h3 id={id} className={className}>
      {children}
    </h3>
  );
}

/** The calculator's root: Print prints only this, and the hub keeps it mounted between visits. */
export function CalculatorRoot({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div data-calculator={id} className="space-y-6">
      {children}
    </div>
  );
}

export function CalculatorLayout({
  inputs,
  result,
  after,
}: {
  inputs: ReactNode;
  result: ReactNode;
  /** More to use with the result in view, such as a reference table: under the inputs on wide
   *  screens, after the result on a phone. */
  after?: ReactNode;
}) {
  return (
    <div
      className={cx(
        'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start',
        // The second row takes what the result is taller by, so `after` sits right under the inputs.
        after !== undefined && 'lg:grid-rows-[auto_1fr]',
      )}
    >
      <div className="min-w-0 space-y-6">{inputs}</div>
      {/* Sticky beside the inputs while they are the longer column. A card taller than the screen
          isn't given its own scroll bar: it moves with the page, so nothing scrolls inside it. */}
      <div
        className={cx(
          'min-w-0 lg:sticky lg:top-20 print:static',
          after !== undefined && 'lg:col-start-2 lg:row-span-2 lg:row-start-1',
        )}
      >
        {result}
      </div>
      {after !== undefined && <div className="min-w-0 lg:col-start-1 lg:row-start-2">{after}</div>}
    </div>
  );
}

const panelClass = 'rounded-card border border-line bg-surface p-5 shadow-card sm:p-6';

/** The inputs card: a heading, an "Example" badge while nothing has been changed, the fields. */
export function InputsPanel({
  title,
  isExample,
  notice,
  children,
}: {
  title: string;
  isExample: boolean;
  /** A message above the fields, such as values a shared link carried that weren't valid. */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={panelClass}>
      <div className="mb-5 flex min-h-6 flex-wrap items-center justify-between gap-2">
        <CalcHeading id={headingId} className="text-lg font-bold text-fg">
          {title}
        </CalcHeading>
        {isExample && (
          <Badge tone="accent">
            <span>Example</span>
            <span className="sr-only">: change any value</span>
          </Badge>
        )}
      </div>
      {notice && <div className="mb-5">{notice}</div>}
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** A table to read beside the result, for the layout's `after` slot: a heading, how to read it. */
export function TablePanel({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={panelClass}>
      <CalcHeading id={headingId} className="text-lg font-bold text-fg">
        {title}
      </CalcHeading>
      {note && <p className="mt-1 text-sm leading-6 text-pretty text-fg-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A quiet note at the top of the inputs, such as "Some values in the link weren't valid". */
export function InputsNotice({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-control bg-warning-soft px-3 py-2.5 text-sm leading-6 text-fg-muted">
      <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-on-warning-soft" />
      <span>{children}</span>
    </p>
  );
}

/**
 * The result card, always in the same order: the headline answer, one plain sentence, the
 * breakdown, a visual, the actions, then "How we worked this out" and the sources. When the
 * inputs can't give an answer yet, `placeholder` says what's missing instead of showing a wrong
 * number.
 */
export function ResultPanel({
  id,
  label,
  value,
  badges,
  aside,
  ready,
  placeholder,
  explanation,
  breakdown,
  visual,
  actions,
  formula,
  sources,
}: {
  /** The card's id: the sticky bar's "See details" scrolls here. */
  id: string;
  label: string;
  value: ReactNode;
  /** Beside the label: "Example", "Estimate", "Projection". */
  badges?: ReactNode;
  /** Under the headline, such as the yearly figure beside a monthly one. */
  aside?: ReactNode;
  ready: boolean;
  placeholder?: ReactNode;
  explanation?: ReactNode;
  breakdown?: ReactNode;
  visual?: ReactNode;
  actions?: ReactNode;
  formula?: ReactNode;
  sources?: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={headingId}
      className={cx(panelClass, 'outline-none')}
    >
      <div className="flex min-h-6 flex-wrap items-center gap-2">
        <CalcHeading id={headingId} className="font-sans text-sm font-semibold text-fg-muted">
          {label}
        </CalcHeading>
        {ready && badges}
      </div>
      {ready ? (
        <>
          <p className="mt-1 font-display text-4xl leading-tight font-extrabold tracking-tight break-words text-fg tabular-nums sm:text-[2.75rem]">
            {value}
          </p>
          {aside && <div className="mt-0.5 text-sm text-fg-muted tabular-nums">{aside}</div>}
          {explanation && (
            <p className="mt-3 text-[0.9375rem] leading-6 text-pretty text-fg-muted">
              {explanation}
            </p>
          )}
          {breakdown && <div className="mt-5">{breakdown}</div>}
          {visual && <div className="mt-5">{visual}</div>}
        </>
      ) : (
        <div className="mt-3 rounded-control border border-dashed border-line-strong/40 px-4 py-6 text-sm leading-6 text-fg-muted">
          {placeholder}
        </div>
      )}
      {actions && <div className="mt-6 border-t border-line pt-5 print:hidden">{actions}</div>}
      {ready && formula && <div className="mt-5">{formula}</div>}
      {sources && <div className="mt-5">{sources}</div>}
    </section>
  );
}

export interface BreakdownRow {
  label: ReactNode;
  value: ReactNode;
  /** A total: bold, with a rule above. */
  strong?: boolean;
  /** Small print under the label. */
  note?: ReactNode;
  /** A part of the row above (CGST and SGST under the tax). */
  indent?: boolean;
}

/** The result's lines as a description list: label on the left, amount on the right. */
export function BreakdownList({ rows }: { rows: BreakdownRow[] }) {
  return (
    <dl className="text-[0.9375rem]">
      {rows.map((row, i) => (
        <div
          key={i}
          className={cx(
            'flex items-baseline justify-between gap-4 py-2',
            i > 0 && 'border-t border-line',
            row.strong && 'border-line-strong/50 font-semibold text-fg',
          )}
        >
          <dt
            className={cx(
              'min-w-0',
              row.strong ? 'text-fg' : 'text-fg-muted',
              row.indent && 'pl-4',
            )}
          >
            {row.label}
            {row.note && (
              <span className="block text-xs font-normal text-fg-subtle">{row.note}</span>
            )}
          </dt>
          <dd
            className={cx('shrink-0 text-right tabular-nums', row.strong ? 'text-fg' : 'text-fg')}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Less common inputs, closed until opened: the summary says how many differ from the example, so a
 * changed setting never hides, and when one of them needs fixing.
 */
export function MoreOptions({
  changed,
  title = 'More options',
  problem = false,
  children,
}: {
  changed: number;
  title?: string;
  /** A field inside has an error, which the closed section would hide. */
  problem?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-control border border-line">
      <summary className="flex min-h-12 list-none items-center gap-2 rounded-control px-4 py-2 font-semibold text-fg transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        {problem ? (
          <Badge tone="warning">Needs fixing</Badge>
        ) : (
          changed > 0 && <Badge tone="accent">{changed} changed</Badge>
        )}
        <ChevronDown
          aria-hidden="true"
          className="ml-auto size-5 shrink-0 text-fg-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="space-y-5 border-t border-line px-4 pt-4 pb-5">{children}</div>
    </details>
  );
}

/** One step of the working: what it finds, the sum, and its answer. */
export interface Step {
  label: ReactNode;
  working: ReactNode;
  result: ReactNode;
}

/** More about a result, closed until opened. */
export function ResultDetails({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-control border border-line">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 rounded-control px-4 py-2 text-sm font-semibold text-fg transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-fg-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-4 text-sm leading-6 text-fg-muted">
        {children}
      </div>
    </details>
  );
}

/** "How we worked this out": the real formula with the visitor's own numbers, step by step. */
export function FormulaDetails({
  steps,
  children,
}: {
  steps: Step[];
  /** Notes after the steps: rounding, what isn't covered. */
  children?: ReactNode;
}) {
  return (
    <ResultDetails title="How we worked this out">
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={i}>
            <p className="font-medium text-fg">{step.label}</p>
            <p className="tabular-nums">
              {step.working} = <span className="font-semibold text-fg">{step.result}</span>
            </p>
          </li>
        ))}
      </ol>
      {children}
    </ResultDetails>
  );
}
