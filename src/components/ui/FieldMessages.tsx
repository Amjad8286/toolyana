import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { errorClass, errorId, hintClass, hintId } from './field-styles';

/** What to fix in a field, under it: linked to the field with aria-describedby. */
export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={errorId(id)} className={errorClass}>
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{error}</span>
    </p>
  );
}

/** A field's standing hint, under it. */
export function FieldHint({ id, hint }: { id: string; hint?: ReactNode }) {
  if (!hint) return null;
  return (
    <p id={hintId(id)} className={hintClass}>
      {hint}
    </p>
  );
}
