import { Plus, ShieldCheck, Undo2, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { collectList, type Incoming } from './collect';

/** What a workspace calls its files, and which ones its picker offers. */
export interface DropWords {
  icon: LucideIcon;
  /** "Drop images here" */
  drop: string;
  /** While files are over the page: "Drop to add your images" */
  dropping: string;
  /** On touch screens, which have no dropping: "Add your images" */
  add: string;
  /** "Choose images" */
  choose: string;
  /** Under the title: "or paste them, or choose them from your device" */
  hint: string;
  /** What can be added, and how much. */
  formats: string;
  /** "Your images stay on your device" */
  privacy: string;
  /** The picker's filter. */
  accept: string;
  /** False when the tool works on one file at a time. */
  multiple: boolean;
}

/** A hidden file input, opened by any "Choose…" or "Add more" button. */
export function FileInput({
  inputRef,
  words,
  onFiles,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  words: Pick<DropWords, 'accept' | 'multiple'>;
  onFiles: (incoming: Incoming[]) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      multiple={words.multiple}
      accept={words.accept}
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

/** "12 images removed." and Undo, after Clear all or Start over. */
export function UndoBar({
  message,
  onUndo,
  undoRef,
}: {
  message: string;
  onUndo: () => void;
  undoRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-4 py-2.5">
      <p className="text-sm text-fg">{message}</p>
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
  words,
  dragging,
  onFiles,
  undo,
}: {
  words: DropWords;
  dragging: boolean;
  onFiles: (incoming: Incoming[]) => void;
  /** Present while a Clear all can still be undone. */
  undo: { message: string; onUndo: () => void } | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const hadUndo = useRef(false);
  const hasUndo = undo !== null;
  const Icon = words.icon;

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
      {undo && <UndoBar message={undo.message} onUndo={undo.onUndo} undoRef={undoButton} />}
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
          <Icon className="size-7" />
        </div>
        <p className="font-display text-xl font-semibold text-fg">
          <span className="pointer-coarse:hidden">{dragging ? words.dropping : words.drop}</span>
          <span className="hidden pointer-coarse:inline">{words.add}</span>
        </p>
        <p className="mt-1 text-sm text-fg-muted pointer-coarse:hidden">{words.hint}</p>
        <Button ref={choose} size="lg" className="mt-5" onClick={open}>
          <Plus aria-hidden="true" />
          {words.choose}
        </Button>
        <p className="mt-5 max-w-md text-sm text-fg-muted">{words.formats}</p>
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-success-soft">
          <ShieldCheck aria-hidden="true" className="size-4.5" />
          {words.privacy}
        </p>
      </div>
      <FileInput inputRef={input} words={words} onFiles={onFiles} />
    </div>
  );
}
