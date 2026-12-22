/**
 * Joins class names, skipping the falsy parts: `cx('a', on && 'b')`. It does not resolve
 * conflicts: CSS order, not class order, decides between two utilities for the same property, so
 * never pass a component a class that fights its own (`hidden` on an `inline-grid` IconButton).
 * Wrap it instead (`<span className="hidden sm:contents">`).
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
