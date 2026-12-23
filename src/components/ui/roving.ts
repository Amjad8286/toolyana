/**
 * When item `index` of `count` is about to leave a list, the index (in the list as it is now) of
 * the item that should take focus instead: the next one, or the previous one if the last item is
 * going. Null when nothing will be left, or `index` is not in the list.
 */
export function neighbourAfterRemoval(index: number, count: number): number | null {
  if (index < 0 || index >= count || count <= 1) return null;
  return index + 1 < count ? index + 1 : index - 1;
}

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
