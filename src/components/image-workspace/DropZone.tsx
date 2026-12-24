import { ImageUp, Plus, ShieldCheck, Undo2 } from 'lucide-react';
import { useEffect, useRef, type RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { ACCEPT, collectList } from './collect';
import type { Incoming } from './session';

/** A hidden multi-file input, opened by any "Choose images" or "Add more" button. */
export function FileInput({
  inputRef,
  onFiles,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onFiles: (incoming: Incoming[]) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={ACCEPT}
      hidden
      onChange={(e) => {
        const incoming = collectList(e.currentTarget.files);
        // Clear it, so choosing the same file again still fires a change.
        e.currentTarget.value = '';
        if (incoming.length > 0) onFiles(incoming);
      }}
    />
  );
}

/** "12 images removed. Undo" after Clear all or Start over. */
export function UndoBar({
  count,
  onUndo,
  undoRef,
}: {
  count: number;
  onUndo: () => void;
  undoRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-4 py-2.5">
      <p className="text-sm text-fg">
        {count === 1 ? '1 image removed.' : `${count.toLocaleString('en-US')} images removed.`}
      </p>
      <Button ref={undoRef} size="sm" variant="outline" onClick={onUndo}>
        <Undo2 aria-hidden="true" />
        Undo
      </Button>
    </div>
  );
}

/**
 * The empty state: one big target for a click, a drop (files or folders) or a paste. Sized so
 * the button shows without scrolling on a 390 × 844 phone.
 */
export function DropZone({
  dragging,
  onFiles,
  undo,
}: {
  dragging: boolean;
  onFiles: (incoming: Incoming[]) => void;
  /** Present while a Clear all can still be undone. */
  undo: { count: number; onUndo: () => void } | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const hadUndo = useRef(false);
  const hasUndo = undo !== null;

  // Clear all removed the button that had focus: move it to Undo, then back to Choose once
  // Undo goes away, so it never falls back to the top of the page.
  useEffect(() => {
    const lost = document.activeElement === document.body || !document.activeElement;
    if (hasUndo && !hadUndo.current && lost) undoButton.current?.focus();
    if (!hasUndo && hadUndo.current && lost) choose.current?.focus();
    hadUndo.current = hasUndo;
  }, [hasUndo]);

  const open = () => input.current?.click();

  return (
    <div>
      {undo && <UndoBar count={undo.count} onUndo={undo.onUndo} undoRef={undoButton} />}
      {/* The whole zone opens the picker for mouse users; the button inside does it for everyone. */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget || !(e.target as HTMLElement).closest('button')) open();
        }}
        className={cx(
          'flex cursor-pointer flex-col items-center rounded-card border-2 border-dashed px-5 py-8 text-center transition-colors duration-150 motion-reduce:transition-none sm:py-14',
          dragging
            ? 'border-accent bg-accent-soft'
            : 'border-line-strong/50 bg-surface hover:border-accent/60',
        )}
      >
        <div
          aria-hidden="true"
          className="mb-4 grid size-14 place-items-center rounded-tile bg-accent-soft text-on-accent-soft"
        >
          <ImageUp className="size-7" />
        </div>
        <p className="font-display text-xl font-semibold text-fg">
          <span className="pointer-coarse:hidden">
            {dragging ? 'Drop to add your images' : 'Drop images here'}
          </span>
          <span className="hidden pointer-coarse:inline">Add your images</span>
        </p>
        <p className="mt-1 text-sm text-fg-muted pointer-coarse:hidden">
          or paste them, or choose them from your device
        </p>
        <Button ref={choose} size="lg" className="mt-5" onClick={open}>
          <Plus aria-hidden="true" />
          Choose images
        </Button>
        <p className="mt-5 max-w-md text-sm text-fg-muted">
          JPG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC. Up to 50 MB each, as many as you like.
        </p>
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-success-soft">
          <ShieldCheck aria-hidden="true" className="size-4.5" />
          Your images stay on your device
        </p>
      </div>
      <FileInput inputRef={input} onFiles={onFiles} />
    </div>
  );
}
