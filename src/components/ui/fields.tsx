import { Check, ChevronDown } from 'lucide-react';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { cx } from './cx';
import { describedBy, fieldInputClass, hintClass, hintId } from './field-styles';
import { FieldLabel } from './FieldLabel';
import { FieldError, FieldHint } from './FieldMessages';
import { rovingTarget } from './roving';

export { FieldError } from './FieldMessages';
export { MoneyField } from './MoneyField';

interface NumberFieldProps {
  id: string;
  label: string;
  value: number | '';
  onChange: (value: number | '') => void;
  prefix?: string;
  suffix?: string;
  step?: number;
  min?: number;
  max?: number;
  hint?: ReactNode;
  /** What to fix, shown under the field; marks it invalid. */
  error?: string;
  /** A one-sentence explanation of the term, behind a "?" beside the label. */
  info?: ReactNode;
  onBlur?: () => void;
}

export function NumberField({
  id,
  label,
  value,
  onChange,
  prefix,
  suffix,
  step,
  min = 0,
  max,
  hint,
  error,
  info,
  onBlur,
}: NumberFieldProps) {
  return (
    <div>
      <FieldLabel id={id} label={label} info={info} />
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-subtle">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step ?? 'any'}
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error, hint })}
          className={fieldInputClass(
            Boolean(error),
            'tabular-nums',
            prefix && 'pl-8',
            suffix && 'pr-12',
          )}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-fg-subtle">
            {suffix}
          </span>
        )}
      </div>
      <FieldError id={id} error={error} />
      <FieldHint id={id} hint={hint} />
    </div>
  );
}

interface TextFieldProps extends Omit<
  ComponentProps<'input'>,
  'id' | 'value' | 'onChange' | 'type'
> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'search' | 'email' | 'url' | 'password' | 'date';
  hint?: ReactNode;
  error?: string;
  info?: ReactNode;
  /** A decorative icon inside the field, on the left (a search glass). */
  icon?: ReactNode;
  /** A unit inside the field, on the right ("ft", "in 12"). */
  suffix?: string;
  /** Keep the label for screen readers only, when the icon and placeholder make it obvious. */
  hideLabel?: boolean;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  hint,
  error,
  info,
  icon,
  suffix,
  hideLabel,
  className, // sizes the wrapper (label + input), not the input
  ...props
}: TextFieldProps) {
  const hasIcon = Boolean(icon);
  return (
    <div className={className}>
      <FieldLabel id={id} label={label} info={info} hideLabel={hideLabel} />
      <div className="relative">
        {hasIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-subtle [&_svg]:size-5"
          >
            {icon}
          </span>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error, hint })}
          className={fieldInputClass(
            Boolean(error),
            hasIcon && 'pl-10',
            suffix && 'pr-16',
            // The browser's own clear button clashes with the design; Esc still clears.
            type === 'search' && '[&::-webkit-search-cancel-button]:appearance-none',
            // iPhones give an empty date no height, and one of its own to a filled one.
            type === 'date' && 'min-h-11.5 appearance-none',
          )}
          {...props}
        />
        {suffix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-fg-subtle"
          >
            {suffix}
          </span>
        )}
      </div>
      <FieldError id={id} error={error} />
      <FieldHint id={id} hint={hint} />
    </div>
  );
}

interface TextAreaFieldProps extends Omit<ComponentProps<'textarea'>, 'id' | 'value' | 'onChange'> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string;
}

/** Text of more than one line. `rows` is how many show at first. */
export function TextAreaField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  className, // styles the text area itself, such as a font for codes
  ...props
}: TextAreaFieldProps) {
  return (
    <div>
      <FieldLabel id={id} label={label} />
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { error, hint })}
        className={fieldInputClass(Boolean(error), 'block resize-y', className)}
        {...props}
      />
      <FieldError id={id} error={error} />
      <FieldHint id={id} hint={hint} />
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  /** Puts the options under headings (`<optgroup>`), in this order. */
  groups?: { label: string; values: readonly T[] }[];
  hint?: ReactNode;
  error?: string;
  info?: ReactNode;
}

export function SelectField<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
  groups,
  hint,
  error,
  info,
}: SelectFieldProps<T>) {
  const option = (o: { value: T; label: string }) => (
    <option key={o.value} value={o.value}>
      {o.label}
    </option>
  );
  return (
    <div>
      <FieldLabel id={id} label={label} info={info} />
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error, hint })}
          className={fieldInputClass(Boolean(error), 'appearance-none pr-10')}
        >
          {groups
            ? groups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {options.filter((o) => g.values.includes(o.value)).map(option)}
                </optgroup>
              ))
            : options.map(option)}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-fg-subtle"
        />
      </div>
      <FieldError id={id} error={error} />
      <FieldHint id={id} hint={hint} />
    </div>
  );
}

/**
 * A radio group drawn as a segmented control. One tab stop: arrow keys, Home and End move the
 * selection, as in a native radio group.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  labelledBy,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
  /** The id of a visible label, used in place of `label` when there is one. */
  labelledBy?: string;
}) {
  const selected = options.findIndex((o) => o.value === value);
  const tabStop = selected === -1 ? 0 : selected;
  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="inline-flex max-w-full flex-wrap gap-1 rounded-control bg-surface-2 p-1"
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={i === selected}
          tabIndex={i === tabStop ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            const next = rovingTarget(e.key, i, options.length);
            const target = next === null ? undefined : options[next];
            if (next === null || !target) return;
            e.preventDefault();
            onChange(target.value);
            e.currentTarget.parentElement
              ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
              [next]?.focus();
          }}
          className={cx(
            'min-h-9 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none pointer-coarse:min-h-11 pointer-coarse:min-w-11',
            // The border is the chosen pill's edge: the fill alone barely differs from the group.
            // A border, not a ring: Firefox doesn't snap rings to whole pixels, and at a
            // fractional x a 1px ring blurs over two of them to about 2.3:1.
            i === selected
              ? 'border-line-strong bg-surface text-fg shadow-card dark:bg-surface-3'
              : 'border-transparent text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A choice among several values as a row of chips (GST rates, presets): a radio group with one
 * tab stop, like `Segmented`, for longer lists that wrap. The chosen chip shows a tick as well as
 * its colour.
 */
export function ChoiceChips<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
  info,
  hint,
  hideLabel,
}: {
  id: string;
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; ariaLabel?: string }[];
  info?: ReactNode;
  hint?: ReactNode;
  hideLabel?: boolean;
}) {
  const selected = options.findIndex((o) => o.value === value);
  const tabStop = selected === -1 ? 0 : selected;
  const labelId = `${id}-label`;
  return (
    <div>
      <FieldLabel
        id={id}
        label={label}
        info={info}
        as="span"
        labelId={labelId}
        hideLabel={hideLabel}
      />
      <div
        id={id}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={describedBy(id, { hint })}
        className="flex flex-wrap gap-2"
      >
        {options.map((o, i) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={i === selected}
            aria-label={o.ariaLabel}
            tabIndex={i === tabStop ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const next = rovingTarget(e.key, i, options.length);
              const target = next === null ? undefined : options[next];
              if (next === null || !target) return;
              e.preventDefault();
              onChange(target.value);
              e.currentTarget.parentElement
                ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
                [next]?.focus();
            }}
            className={cx(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold tabular-nums transition-colors duration-150 motion-reduce:transition-none pointer-coarse:min-h-11',
              i === selected
                ? 'border-accent bg-accent-soft text-on-accent-soft'
                : 'border-line-strong bg-surface text-fg hover:bg-surface-2',
            )}
          >
            {i === selected && <Check aria-hidden="true" className="-ml-1 size-4 stroke-[2.5]" />}
            {o.label}
          </button>
        ))}
      </div>
      <FieldHint id={id} hint={hint} />
    </div>
  );
}

export function Checkbox({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  // The label is the whole row, so a tap anywhere on it counts: 44 px tall on touch screens.
  return (
    <label
      htmlFor={id}
      className="group/tick flex min-h-9 items-center gap-3 text-sm text-fg pointer-coarse:min-h-11"
    >
      <TickBox id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/**
 * A tick box in the theme's colours. The browser's own fades into dark panels, under 3:1, so
 * this one draws its edge in line-strong and, ticked, fills with accent: each stands out at
 * least 3:1 in light and dark (WCAG 1.4.11), and so does the tick on the fill. It is still a
 * real checkbox, so clicks, Space, its label and screen readers work as they always do. In
 * forced-colours mode the system draws it. Put it in a label with `group/tick`, so pointing
 * anywhere on the label shows on the box.
 */
export function TickBox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <span className={cx('grid size-5 shrink-0 place-items-center', className)}>
      <input
        type="checkbox"
        {...props}
        className="peer col-start-1 row-start-1 size-5 cursor-pointer appearance-none rounded-md border-2 border-line-strong bg-surface transition-colors duration-150 checked:border-accent checked:bg-accent enabled:group-hover/tick:border-accent disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none forced-colors:appearance-auto"
      />
      <Check
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 size-3.5 scale-50 stroke-3 text-surface opacity-0 transition duration-150 peer-checked:scale-100 peer-checked:opacity-100 motion-reduce:transition-none forced-colors:hidden"
      />
    </span>
  );
}

export function Range({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  valueLabel,
  hint,
  action,
  onDoubleClick,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** What to show for the value ("80%"); defaults to the number. */
  valueLabel?: string;
  hint?: string;
  /** A small control after the value, such as a reset button. */
  action?: ReactNode;
  onDoubleClick?: () => void;
}) {
  // Where the fill starts and ends, as fractions of the range (the .range styles draw it). A
  // slider that runs through 0, such as −100 to 100, fills out from 0, so 0 shows as no fill.
  const fraction = (v: number) =>
    max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0;
  const origin = fraction(Math.min(max, Math.max(min, 0)));
  const at = fraction(value);
  const fill = {
    '--from': String(Math.min(origin, at)),
    '--to': String(Math.max(origin, at)),
  } as CSSProperties;

  return (
    <div>
      <div
        className={cx(
          'mb-1.5 flex justify-between gap-3',
          action ? 'min-h-8 items-center' : 'items-baseline',
        )}
      >
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
        </label>
        <span className="flex items-center gap-1">
          <output htmlFor={id} className="text-sm font-medium text-fg-muted tabular-nums">
            {valueLabel ?? value}
          </output>
          {action}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={onDoubleClick}
        aria-describedby={hint ? hintId(id) : undefined}
        aria-valuetext={valueLabel}
        className="range h-11 w-full"
        style={fill}
      />
      {hint && (
        <p id={hintId(id)} className={hintClass}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function ResultRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: ReactNode;
  strong?: boolean;
}) {
  return (
    <div
      className={cx(
        'flex items-center justify-between gap-4 py-2',
        strong ? 'text-lg font-bold text-fg' : 'text-fg-muted',
      )}
    >
      <span>{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  );
}

/**
 * The headline result of a tool: one big number, with an optional label above it (leave it out
 * when the panel's `PanelTitle` already names the number) and an optional caption below.
 */
export function ResultHero({
  label,
  value,
  caption,
}: {
  label?: string;
  value: ReactNode;
  caption?: ReactNode;
}) {
  return (
    <div className="rounded-card bg-accent-soft px-5 py-4">
      {label && <p className="mb-1 text-sm font-medium text-fg-muted">{label}</p>}
      <p className="font-display text-4xl leading-tight font-extrabold tracking-tight break-words text-on-accent-soft tabular-nums">
        {value}
      </p>
      {caption && <p className="mt-1 text-sm text-fg-muted">{caption}</p>}
    </div>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx('rounded-card border border-line bg-surface p-5 shadow-card sm:p-6', className)}
    >
      {children}
    </div>
  );
}

/** The small uppercase `h2` that names a tool's results panel ("Your estimate", "Result"). */
export function PanelTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-3 text-sm font-semibold tracking-wide text-fg-subtle uppercase">
      {children}
    </h2>
  );
}

export const num = (v: number | '') => (v === '' ? 0 : v);
