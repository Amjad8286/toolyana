/* eslint-disable @next/next/no-img-element -- previews are local blob: URLs, which next/image cannot optimise */

import { Columns2, LoaderCircle, Redo2, Undo2 } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState, type Ref, type RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { cx } from '@/components/ui/cx';
import { getEngine } from '@/lib/image/engine';
import { errorMessage, toErrorCode } from '@/lib/image/errors';
import { outputSize } from '@/lib/image/geometry';
import type { ErrorCode, Operation, Size } from '@/lib/image/types';
import { BeforeAfter } from './BeforeAfter';
import { dims } from './FileCard';
import type { BuiltJob, ReadyItem } from './store';

type Shown = { key: string; url: string } | { key: string; error: ErrorCode };

/** Room left around the image on the stage, in CSS pixels: the focus ring fits in it. */
const MARGIN = 12;

/** How a button that can't be used now looks: as if disabled, but still focusable. */
const UNAVAILABLE =
  'aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:hover:text-fg-muted';

/** An element's content size, kept up to date. */
function useSize(ref: RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((s) => (s && s.width === width && s.height === height ? s : { width, height }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** `image` scaled to fit inside `room`, larger or smaller, in whole pixels. */
function contain(image: Size, room: Size): Size | null {
  const k = Math.min(room.width / image.width, room.height / image.height);
  if (!(k > 0)) return null;
  return {
    width: Math.max(1, Math.floor(image.width * k)),
    height: Math.max(1, Math.floor(image.height * k)),
  };
}

/** "⌘Z" on Apple keyboards, "Ctrl+Z" elsewhere. */
function shortcut(keys: string): string {
  const apple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
  return apple ? `⌘${keys.replace('Shift+', '⇧')}` : `Ctrl+${keys}`;
}

export interface StudioHistory {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** What the last undo or redo did, said to screen readers. */
  notice: string;
}

/**
 * The editor's stage: the selected image, large, redrawn as the settings change, with Undo,
 * Redo and a before-and-after Compare above it. Every change asks for a new preview at once:
 * the engine draws one at a time and skips any it has been asked past, so a slider drag
 * redraws as fast as the device can. The stage keeps its size whatever loads, so nothing moves.
 */
export function StudioCanvas({
  item,
  job,
  history,
  headingId,
  headingRef,
}: {
  item: ReadyItem | null;
  job: BuiltJob | null;
  history: StudioHistory;
  headingId: string;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const [compare, setCompare] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  const [original, setOriginal] = useState<{ key: string; url: string } | null>(null);
  const shownKey = useRef<string | null>(null);
  const originalKeyRef = useRef<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const room = useSize(stage);

  const key = item && job ? `${item.id}|${JSON.stringify([job.operations, job.output])}` : null;
  // The original as this output saves it, for the comparison.
  const originalKey = item && job ? `${item.id}|${JSON.stringify(job.output)}` : null;

  const render = useEffectEvent((operations: Operation[]) =>
    item && job
      ? getEngine().preview(item.id, {
          file: item.file,
          info: item.info,
          size: { width: item.width, height: item.height },
          operations,
          output: job.output,
        })
      : Promise.resolve(null),
  );

  // The result first, then the original when comparing: one request at a time, so neither
  // pushes the other out of the engine's queue.
  useEffect(() => {
    if (!key) return;
    let live = true;
    void (async () => {
      if (shownKey.current !== key) {
        try {
          const result = await render(job!.operations);
          // Null: a newer request took its place, and that one's turn will finish the work.
          if (!live || !result) return;
          shownKey.current = key;
          setShown({ key, url: URL.createObjectURL(result.blob) });
        } catch (error) {
          if (live) setShown({ key, error: toErrorCode(error) });
          return;
        }
      }
      if (!compare || !originalKey || originalKeyRef.current === originalKey) return;
      const result = await render([]).catch(() => null);
      if (!live || !result) return;
      originalKeyRef.current = originalKey;
      setOriginal({ key: originalKey, url: URL.createObjectURL(result.blob) });
    })();
    return () => {
      live = false;
    };
    // `job` and `originalKey` follow `key`, which names them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, compare]);

  // Each URL lives until the next one replaces it.
  useEffect(() => {
    if (!shown || !('url' in shown)) return;
    const { url } = shown;
    return () => URL.revokeObjectURL(url);
  }, [shown]);
  useEffect(() => {
    if (!original) return;
    const { url } = original;
    return () => URL.revokeObjectURL(url);
  }, [original]);

  const size =
    item && job ? outputSize({ width: item.width, height: item.height }, job.operations) : null;
  const box =
    size && room
      ? contain(size, {
          width: room.width - 2 * MARGIN,
          height: room.height - 2 * MARGIN,
        })
      : null;
  const stale = !shown || shown.key !== key;
  // A preview of another image is never shown for this one, even for a moment.
  const own = shown && item && shown.key.startsWith(`${item.id}|`) ? shown : null;
  const url = own && 'url' in own ? own.url : null;
  const before = original && original.key === originalKey ? original.url : null;
  const comparing = compare && url !== null && before !== null && size !== null;
  const name = item?.file.name ?? '';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            ref={headingRef}
            id={headingId}
            tabIndex={-1}
            className="truncate font-display text-base font-semibold text-fg outline-none"
            title={name || undefined}
          >
            <span className="sr-only">Preview of </span>
            {item ? name : 'Preview'}
          </h2>
          <p className="text-xs text-fg-muted tabular-nums">
            {size ? `${dims(size.width, size.height)} px` : 'Choose an image to edit'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {/* Marked unavailable, not disabled, so focus stays on a button pressed until it runs
              out, instead of falling back to the top of the page. */}
          <IconButton
            label="Undo"
            title={`Undo (${shortcut('Z')})`}
            aria-keyshortcuts="Control+Z Meta+Z"
            aria-disabled={!history.canUndo}
            onClick={history.canUndo ? history.onUndo : undefined}
            className={UNAVAILABLE}
          >
            <Undo2 aria-hidden="true" />
          </IconButton>
          <IconButton
            label="Redo"
            title={`Redo (${shortcut('Shift+Z')})`}
            aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
            aria-disabled={!history.canRedo}
            onClick={history.canRedo ? history.onRedo : undefined}
            className={UNAVAILABLE}
          >
            <Redo2 aria-hidden="true" />
          </IconButton>
          <Button
            size="sm"
            variant="outline"
            aria-pressed={compare}
            disabled={!item || !job}
            onClick={() => setCompare((c) => !c)}
            className="aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft"
          >
            <Columns2 aria-hidden="true" />
            Compare
          </Button>
        </div>
      </div>
      <p role="status" className="sr-only">
        {history.notice}
      </p>

      <div
        ref={stage}
        className="relative grid h-[clamp(12rem,34dvh,22rem)] place-items-center overflow-hidden rounded-card border border-line bg-surface-2 lg:h-[min(62dvh,40rem)]"
      >
        {box && item && !(own && 'error' in own) && (
          <div
            // The comparison's focus ring, outside the box, which clips what is inside it.
            className="relative overflow-hidden rounded-control bg-checker shadow-card outline-offset-2 outline-ring has-[input:focus-visible]:outline-2"
            style={{ width: box.width, height: box.height }}
          >
            {comparing ? (
              <BeforeAfter
                fill
                before={before}
                after={url}
                width={size.width}
                height={size.height}
                label={name}
              />
            ) : url ? (
              <img
                src={url}
                alt={`Preview of ${name} with these settings`}
                draggable={false}
                className="absolute inset-0 size-full object-contain"
              />
            ) : (
              // Until its first preview: the image as it is, small.
              <img
                src={item.thumbUrl}
                alt=""
                draggable={false}
                className="absolute inset-0 size-full object-contain opacity-70"
              />
            )}
          </div>
        )}
        {own && 'error' in own && !stale && (
          <p className="px-4 text-center text-sm text-on-danger-soft">{errorMessage(own.error)}</p>
        )}
        {!item && (
          <p className="px-4 text-center text-sm text-fg-muted">Choose an image to preview it.</p>
        )}
        {item && !job && (
          <p className="px-4 text-center text-sm text-fg-muted">
            Fix the settings to see a preview.
          </p>
        )}
        {/* Only after a moment: a quick redraw while dragging shouldn't flash it. */}
        {key && (stale || (compare && !comparing)) && (
          <span
            aria-hidden="true"
            className={cx(
              'absolute right-3 bottom-3 grid size-8 place-items-center rounded-full bg-surface/90 text-fg-muted shadow-card',
              'animate-fade-in [animation-delay:400ms] [animation-fill-mode:both]',
            )}
          >
            <LoaderCircle className="size-4.5 animate-spin motion-reduce:animate-none" />
          </span>
        )}
      </div>
    </div>
  );
}
