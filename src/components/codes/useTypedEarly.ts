import { useEffect, useEffectEvent } from 'react';

/**
 * Takes over what was typed or pasted into a field before the page's code had loaded, as on a slow
 * connection. React keeps such text in the field but doesn't report it.
 */
export function useTypedEarly(id: string, onText: (text: string) => void): void {
  const report = useEffectEvent(onText);
  useEffect(() => {
    const field = document.getElementById(id);
    if (field instanceof HTMLInputElement && field.value) report(field.value);
  }, [id]);
}
