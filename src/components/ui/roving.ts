/**
 * Keyboard movement for a roving-tabindex group (radio-style segmented controls): the index that
 * should take focus after `key` is pressed on item `current` of `count`, or null when the key is
 * not one the group handles. Arrows wrap around; Home and End jump to the ends.
 */
export function rovingTarget(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (current + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
