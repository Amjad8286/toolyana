'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  caretAfter,
  countSignificant,
  formatEditable,
  GROUPING,
  inWordsIN,
  parseNumberInput,
  type Currency,
} from '@/lib/calculator/format';
import { describedBy, fieldInputClass, hintClass } from './field-styles';
import { FieldLabel } from './FieldLabel';
import { FieldError, FieldHint } from './FieldMessages';

interface MoneyFieldProps {
  id: string;
  label: string;
  value: number | '';
  onChange: (value: number | '') => void;
  currency: Currency;
  /** Most decimal places typed: 2 (paise or cents) by default, 0 for whole amounts. */
  decimals?: number;
  /** Most whole digits: 13 by default, up to ₹9,99,99,99,99,999. */
  maxDigits?: number;
  hint?: ReactNode;
  /** What to fix, shown under the field; marks it invalid. */
  error?: string;
  /** A one-sentence explanation of the term, behind a "?" beside the label. */
  info?: ReactNode;
  /** Inside the field after the number, such as "/ month". */
  suffix?: string;
  /** For rupees, the amount in words under the field ("12 lakh"). On by default. */
  words?: boolean;
  placeholder?: string;
  onBlur?: () => void;
}

const SYMBOL: Record<Currency, string> = { INR: '₹', USD: '$' };
const EXAMPLE: Record<Currency, string> = { INR: '12,00,000', USD: '65,000' };

/**
 * An amount field that groups digits as they are typed (₹12,00,000 or $65,000) on a numeric
 * keypad. The type="number" field can't show grouping. The caret keeps its place among the digits
 * while commas come and go, Backspace next to a comma deletes the digit beyond it, and a pasted
 * "₹12,00,000" or "Rs. 12,00,000.50" is read as the number it shows.
 */
export function MoneyField({
  id,
  label,
  value,
  onChange,
  currency,
  decimals = 2,
  maxDigits = 13,
  hint,
  error,
  info,
  suffix,
  words = true,
  placeholder,
  onBlur,
}: MoneyFieldProps) {
  const grouping = GROUPING[currency];
  const display = (v: number | '') =>
    v === ''
      ? ''
      : formatEditable(
          Number.isInteger(v) ? String(v) : v.toFixed(decimals).replace(/\.?0+$/, ''),
          grouping,
          decimals,
          maxDigits,
        ).text;

  const ref = useRef<HTMLInputElement>(null);
  // The text shown and where the caret goes after it changes (null: leave the caret alone).
  const [field, setField] = useState<{ text: string; caret: number | null }>(() => ({
    text: display(value),
    caret: null,
  }));
  const [pasteError, setPasteError] = useState(false);

  // A new value from outside (reset, an example, a shared link) replaces the text, unless the
  // text already means that value: "12." stays while someone is typing "12.5".
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (formatEditable(field.text, grouping, decimals, maxDigits).value !== value) {
      setField({ text: display(value), caret: null });
    }
  }

  useLayoutEffect(() => {
    const input = ref.current;
    if (field.caret === null || !input || document.activeElement !== input) return;
    input.setSelectionRange(field.caret, field.caret);
  }, [field]);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const raw = input.value;
    const before = raw.slice(0, input.selectionStart ?? raw.length);
    const next = formatEditable(raw, grouping, decimals, maxDigits);
    setPasteError(false);
    // A new object each time, so the caret is put back even when the text didn't change (a
    // letter typed and dropped).
    setField({ text: next.text, caret: caretAfter(next.text, countSignificant(before)) });
    setShown(next.value);
    if (next.value !== value) onChange(next.value);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const at = input.selectionStart;
    if (at === null || at !== input.selectionEnd) return;
    // Step over a comma, so the key deletes the digit beyond it instead of nothing.
    if (e.key === 'Backspace' && input.value[at - 1] === ',') {
      input.setSelectionRange(at - 1, at - 1);
    } else if (e.key === 'Delete' && input.value[at] === ',') {
      input.setSelectionRange(at + 1, at + 1);
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    // Pasted text with anything but an amount in it is refused whole, not half-read.
    if (parseNumberInput(e.clipboardData.getData('text')) === null) {
      e.preventDefault();
      setPasteError(true);
    }
  }

  const shownError =
    error ?? (pasteError ? `Paste a plain amount, such as ${EXAMPLE[currency]}.` : undefined);
  const inWords = currency === 'INR' && words && value !== '' ? inWordsIN(value) : '';
  const wordsId = `${id}-words`;

  return (
    <div>
      <FieldLabel id={id} label={label} info={info} />
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-subtle"
        >
          {SYMBOL[currency]}
        </span>
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder={placeholder}
          value={field.text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={onBlur}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={describedBy(id, {
            error: shownError,
            hint,
            extra: inWords ? [wordsId] : [],
          })}
          className={fieldInputClass(Boolean(shownError), 'pl-8 tabular-nums', suffix && 'pr-20')}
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
      <FieldError id={id} error={shownError} />
      {inWords && (
        <p id={wordsId} className={hintClass}>
          {inWords}
        </p>
      )}
      <FieldHint id={id} hint={hint} />
    </div>
  );
}
