import { cx } from './cx';

/**
 * Classes and ids shared by the form fields (fields.tsx, MoneyField, FieldLabel), so every field
 * looks and announces itself the same way.
 */

// Inputs are 44px tall (text-base line + py-2.5 + border) so they meet the touch target size.
export const inputClass =
  'w-full rounded-control border border-line-strong bg-surface px-3 py-2.5 text-base text-fg shadow-card outline-hidden transition-colors duration-150 placeholder:text-fg-subtle focus:border-accent focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

/** A field whose value needs fixing: the edge turns red, as well as the message below. */
export const invalidClass = 'border-danger focus:border-danger focus:ring-danger/25';

export const labelClass = 'block text-sm font-medium text-fg';
export const hintClass = 'mt-1.5 text-xs leading-5 text-fg-subtle';
export const errorClass = 'mt-1.5 flex gap-1.5 text-sm leading-5 font-medium text-on-danger-soft';

export const hintId = (id: string) => `${id}-hint`;
export const errorId = (id: string) => `${id}-error`;
export const infoId = (id: string) => `${id}-info`;

/** `aria-describedby` for a field: its error first, then its hint and anything else. */
export function describedBy(
  id: string,
  { error, hint, extra }: { error?: string; hint?: unknown; extra?: string[] },
): string | undefined {
  const ids = [error ? errorId(id) : '', hint ? hintId(id) : '', ...(extra ?? [])].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

export const fieldInputClass = (invalid: boolean, ...more: Array<string | false | undefined>) =>
  cx(inputClass, invalid && invalidClass, ...more);
