import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { IconButton } from '@/components/ui/IconButton';

/**
 * Moves a file one place at a time, for those who can't or don't want to drag. With one of them
 * focused, the arrow keys move the file too, and Home and End take it to the ends.
 */
export function MoveButtons({
  name,
  index,
  count,
  direction,
  onMove,
}: {
  name: string;
  /** Its place now, from 0. */
  index: number;
  count: number;
  /** How the files are laid out: under each other, or one after another in rows. */
  direction: 'down' | 'across';
  onMove: (to: number) => void;
}) {
  const down = direction === 'down';
  const go = (to: number) => {
    if (to >= 0 && to < count && to !== index) onMove(to);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const places: Record<string, number> = {
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      Home: 0,
      End: count - 1,
    };
    const to = places[event.key];
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    go(to);
  };
  // aria-disabled rather than disabled, so a button keeps the focus when the file gets to an end.
  return (
    <div className="ml-auto flex gap-1">
      <IconButton
        label={`Move ${name} ${down ? 'up' : 'earlier'}`}
        size="sm"
        aria-disabled={index === 0}
        onClick={() => go(index - 1)}
        onKeyDown={onKeyDown}
        className="aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
      >
        {down ? <ArrowUp /> : <ArrowLeft />}
      </IconButton>
      <IconButton
        label={`Move ${name} ${down ? 'down' : 'later'}`}
        size="sm"
        aria-disabled={index === count - 1}
        onClick={() => go(index + 1)}
        onKeyDown={onKeyDown}
        className="aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
      >
        {down ? <ArrowDown /> : <ArrowRight />}
      </IconButton>
    </div>
  );
}
