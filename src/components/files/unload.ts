/** Asks before the tab closes, while something the visitor made would be lost with it. */

const checks = new Set<() => boolean>();

/** `unsaved` is asked when the tab is about to close. The same function counts once. */
export function warnBeforeUnload(unsaved: () => boolean) {
  if (typeof window === 'undefined') return;
  if (checks.size === 0) {
    window.addEventListener('beforeunload', (event) => {
      if (![...checks].some((check) => check())) return;
      event.preventDefault();
      // Older Chrome and Android WebViews show the prompt only when returnValue is set.
      event.returnValue = '';
    });
  }
  checks.add(unsaved);
}
