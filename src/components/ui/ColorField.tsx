import { useState } from 'react';
import { describedBy, fieldInputClass } from './field-styles';
import { FieldLabel } from './FieldLabel';
import { FieldError } from './FieldMessages';
import { readHex } from './hex';

/** A colour, from the browser's picker or typed as a code. `value` is always #rrggbb. */
export function ColorField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  // What is being typed, until the field is left. Null shows the colour itself.
  const [typed, setTyped] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const error =
    left && typed !== null && !readHex(typed) ? 'Enter a code such as #1a2b3c.' : undefined;
  return (
    <div>
      <FieldLabel id={id} label={label} />
      <div className="flex gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => {
            setTyped(null);
            onChange(e.target.value);
          }}
          aria-label={`${label}: pick a colour`}
          className="h-11.5 w-14 shrink-0 cursor-pointer rounded-control border border-line-strong bg-surface p-1"
        />
        <input
          id={id}
          type="text"
          value={typed ?? value}
          onChange={(e) => {
            setLeft(false);
            setTyped(e.target.value);
            const hex = readHex(e.target.value);
            if (hex) onChange(hex);
          }}
          onBlur={() => {
            setLeft(true);
            if (typed !== null && readHex(typed)) setTyped(null);
          }}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error })}
          className={fieldInputClass(Boolean(error), 'min-w-0 flex-1 tabular-nums')}
        />
      </div>
      <FieldError id={id} error={error} />
    </div>
  );
}
