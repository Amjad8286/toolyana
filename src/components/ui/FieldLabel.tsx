'use client';

import { CircleHelp } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cx } from './cx';
import { infoId, labelClass } from './field-styles';

/**
 * A field's label, with an optional one-sentence explanation of the term (CTC, MAGI, IGST) behind
 * a small "?" button beside it: beside, because a button inside a label is invalid HTML. Tapping
 * it shows the explanation under the label, so it works on a phone, not only on hover.
 *
 * For a group of radios there is no single control to point at: pass `as="span"` and a `labelId`
 * for the group's `aria-labelledby`.
 */
export function FieldLabel({
  id,
  label,
  info,
  as = 'label',
  labelId,
  hideLabel,
}: {
  /** The control's id (a label's `for`) and the base of the explanation's id. */
  id: string;
  label: ReactNode;
  /** One or two plain sentences that explain the term. */
  info?: ReactNode;
  as?: 'label' | 'span';
  labelId?: string;
  hideLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const Label = as;
  const text = typeof label === 'string' ? label : 'this field';
  if (hideLabel && !info) {
    return (
      <Label htmlFor={as === 'label' ? id : undefined} id={labelId} className="sr-only">
        {label}
      </Label>
    );
  }
  return (
    <div className="mb-1.5">
      <div className="flex min-h-5 items-center gap-1">
        <Label
          htmlFor={as === 'label' ? id : undefined}
          id={labelId}
          className={hideLabel ? 'sr-only' : labelClass}
        >
          {label}
        </Label>
        {info && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={infoId(id)}
            onClick={() => setOpen((o) => !o)}
            className="-my-1.5 inline-grid size-7 shrink-0 place-items-center rounded-full text-fg-subtle transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-expanded:text-accent motion-reduce:transition-none pointer-coarse:-my-3 pointer-coarse:size-11"
          >
            <CircleHelp aria-hidden="true" className="size-4" />
            <span className="sr-only">What is {text}?</span>
          </button>
        )}
      </div>
      {info && (
        <div
          id={infoId(id)}
          hidden={!open}
          className={cx(
            'mt-1.5 rounded-control bg-surface-2 px-3 py-2 text-sm leading-6 text-fg-muted',
          )}
        >
          {info}
        </div>
      )}
    </div>
  );
}
