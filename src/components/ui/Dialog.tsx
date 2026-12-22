// Client-only: render it from a client component (it takes an onClose callback, so it is not a
// server-to-client entry point and carries no 'use client' of its own).
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { cx } from './cx';

/** True for a pointer on the backdrop: the event lands on the <dialog> itself, outside its box. */
function onBackdrop(e: MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

const variants = {
  /** A centred modal. */
  center:
    'm-auto w-[min(calc(100%-2rem),32rem)] rounded-card border border-line shadow-pop animate-dialog-in',
  /** The search palette: near the top, wider. */
  palette:
    'mx-auto mt-[10vh] mb-auto w-[min(calc(100%-2rem),40rem)] rounded-card border border-line shadow-pop animate-pop-in',
  /** A panel sliding in from the right edge (mobile menu). */
  sheet:
    'my-0 mr-0 ml-auto h-dvh max-h-none w-[min(100%,22rem)] max-w-none border-l border-line shadow-pop animate-sheet-in',
} as const;

/**
 * A modal on the native `<dialog>`: the browser traps focus, makes the page behind it inert,
 * closes on Esc and returns focus to the opener. `open` drives it; every way of closing
 * (Esc, backdrop click, `close()`) reports back through `onClose`.
 */
export function Dialog({
  open,
  onClose,
  labelledBy,
  variant,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  variant: keyof typeof variants;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Set on pointerdown so a drag that starts inside (selecting text) and ends outside is not a backdrop click.
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onPointerDown={(e) => {
        pressedBackdrop.current = onBackdrop(e);
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && onBackdrop(e)) e.currentTarget.close();
        pressedBackdrop.current = false;
      }}
      className={cx(
        'overflow-hidden bg-surface p-0 text-fg motion-reduce:animate-none',
        variants[variant],
        className,
      )}
    >
      {children}
    </dialog>
  );
}
