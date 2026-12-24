/* eslint-disable @next/next/no-img-element -- the image is a local blob: URL, which next/image cannot optimise */

import { Images } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { dims } from '@/components/image-workspace/FileCard';
import type { EditorProps } from '@/components/image-workspace/tool';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { NumberField, Range } from '@/components/ui/fields';
import { Spinner } from '@/components/ui/States';
import { getEngine } from '@/lib/image/engine';
import { errorMessage, toErrorCode } from '@/lib/image/errors';
import type { ErrorCode, Rect, Size } from '@/lib/image/types';
import {
  moveCrop,
  nudgeCrop,
  ratioValue,
  resizeCrop,
  resolveCrop,
  scaleCrop,
  setCropField,
  toBox,
  type ArrowKey,
  type CropField,
  type CropSettings,
  type Handle,
} from './logic';

/** Room around the image, so the handles on its edges are never cut off. */
const PAD = 24;
/** The tallest the image is drawn at 100 %. */
const MAX_HEIGHT = 360;
/** Dragging never makes the box smaller than this on screen. */
const MIN_ON_SCREEN = 20;
/** Below this on screen, a side has no handle of its own, so the corners stay easy to grab. */
const EDGE_HANDLE_ROOM = 96;

const HANDLES: { handle: Handle; place: string; cursor: string }[] = [
  { handle: 'n', place: 'top-0 left-1/2', cursor: 'cursor-ns-resize' },
  { handle: 'e', place: 'top-1/2 left-full', cursor: 'cursor-ew-resize' },
  { handle: 's', place: 'top-full left-1/2', cursor: 'cursor-ns-resize' },
  { handle: 'w', place: 'top-1/2 left-0', cursor: 'cursor-ew-resize' },
  { handle: 'nw', place: 'top-0 left-0', cursor: 'cursor-nwse-resize' },
  { handle: 'ne', place: 'top-0 left-full', cursor: 'cursor-nesw-resize' },
  { handle: 'se', place: 'top-full left-full', cursor: 'cursor-nwse-resize' },
  { handle: 'sw', place: 'top-full left-0', cursor: 'cursor-nesw-resize' },
];

const ARROWS: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

const FIELDS: { field: CropField; label: string }[] = [
  { field: 'width', label: 'Width' },
  { field: 'height', label: 'Height' },
  { field: 'x', label: 'Left' },
  { field: 'y', label: 'Top' },
];

const same = (a: Rect, b: Rect) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** A box as a share of the image, so it scales with the drawing at any zoom. */
const placed = (r: Rect, size: Size) => ({
  left: `${(r.x / size.width) * 100}%`,
  top: `${(r.y / size.height) * 100}%`,
  width: `${(r.width / size.width) * 100}%`,
  height: `${(r.height / size.height) * 100}%`,
});

const said = (r: Rect) =>
  `${dims(r.width, r.height)} pixels, ${r.x.toLocaleString('en-US')} from the left, ${r.y.toLocaleString('en-US')} from the top.`;

interface Drag {
  pointer: number;
  /** Null moves the whole box. */
  handle: Handle | null;
  x: number;
  y: number;
  start: Rect;
  /** Screen pixels per image pixel. */
  scale: number;
}

/** The selected image with its crop box, which is dragged, typed or moved with the keyboard. */
export default function CropEditor({
  item,
  settings,
  onChange,
  onShare,
}: EditorProps<CropSettings>) {
  const id = useId();
  const size = { width: item.width, height: item.height };
  const ratio = ratioValue(settings.ratio);
  const rect = resolveCrop(size, settings);

  const [draft, setDraft] = useState<Rect | null>(null);
  const shown = draft ?? rect;
  const [typed, setTyped] = useState<Partial<Record<CropField, number | ''>>>({});
  const [zoom, setZoom] = useState(1);
  const [spoken, setSpoken] = useState('');
  const drag = useRef<Drag | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const commit = (next: Rect) => {
    if (!same(next, rect)) onChange({ ...settings, crop: toBox(next, size) });
  };

  // What to draw: the file itself when the browser can show it, else a still from the engine.
  const [broken, setBroken] = useState(false);
  const direct = !broken && item.fileUrl && !item.info.animated ? item.fileUrl : null;
  const [made, setMade] = useState<{ url: string } | { error: ErrorCode } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const render = useEffectEvent(() =>
    getEngine().preview(item.id, {
      file: item.file,
      info: item.info,
      size,
      operations: [],
      output: { format: 'png', quality: 0.9, background: '#ffffff' },
    }),
  );
  useEffect(() => {
    if (direct) return;
    let live = true;
    let url: string | null = null;
    render().then(
      (result) => {
        if (!result) return;
        url = URL.createObjectURL(result.blob);
        if (live) setMade({ url });
        else URL.revokeObjectURL(url);
      },
      (error: unknown) => {
        if (live) setMade({ error: toErrorCode(error) });
      },
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [direct]);
  const src = direct ?? (made && 'url' in made ? made.url : null);
  const failed = !direct && made && 'error' in made ? made.error : null;

  // The drawing fits the panel at 100 % and grows inside a scrolling frame when zoomed.
  const outer = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const fit =
    width > 2 * PAD ? Math.min((width - 2 * PAD) / size.width, MAX_HEIGHT / size.height) : 0;
  const scale = fit * zoom;
  const stageWidth = size.width * scale;
  const stageHeight = size.height * scale;
  const frameHeight = Math.round(size.height * fit) + 2 * PAD;
  const contentWidth = Math.max(width, stageWidth + 2 * PAD);
  const contentHeight = Math.max(frameHeight, stageHeight + 2 * PAD);
  const stageLeft = (contentWidth - stageWidth) / 2;
  const stageTop = (contentHeight - stageHeight) / 2;

  // A new zoom keeps the box in the middle of the frame.
  const centre = useEffectEvent(() => {
    const el = frame.current;
    if (!el) return;
    el.scrollLeft = stageLeft + (rect.x + rect.width / 2) * scale - el.clientWidth / 2;
    el.scrollTop = stageTop + (rect.y + rect.height / 2) * scale - el.clientHeight / 2;
  });
  useLayoutEffect(() => centre(), [zoom]);

  const dragged = (d: Drag, e: PointerEvent) => {
    const dx = (e.clientX - d.x) / d.scale;
    const dy = (e.clientY - d.y) / d.scale;
    if (!d.handle) return moveCrop(size, d.start, dx, dy);
    const min = Math.max(1, Math.round(MIN_ON_SCREEN / d.scale));
    return resizeCrop(size, d.start, d.handle, dx, dy, ratio, min);
  };

  const begin = (e: PointerEvent<HTMLElement>, handle: Handle | null) => {
    if (!e.isPrimary || e.button !== 0 || drag.current || !stage.current) return;
    e.preventDefault();
    e.stopPropagation();
    box.current?.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      pointer: e.pointerId,
      handle,
      x: e.clientX,
      y: e.clientY,
      start: rect,
      scale: stage.current.getBoundingClientRect().width / size.width,
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (d && e.pointerId === d.pointer) setDraft(dragged(d, e));
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    setDraft(null);
    commit(dragged(d, e));
  };
  const onPointerCancel = (e: PointerEvent<HTMLElement>) => {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current = null;
    setDraft(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: Rect | null = null;
    if (ARROWS.has(e.key)) next = nudgeCrop(size, rect, e.key as ArrowKey, e.shiftKey);
    else if (e.key === '+' || e.key === '=') next = scaleCrop(size, rect, 1);
    else if (e.key === '-' || e.key === '_') next = scaleCrop(size, rect, -1);
    if (!next || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    commit(next);
    setSpoken(said(next));
  };

  const typeField = (field: CropField, value: number | '') => {
    setTyped((t) => ({ ...t, [field]: value }));
    const least = field === 'x' || field === 'y' ? 0 : 1;
    if (value !== '' && Number.isFinite(value) && value >= least)
      commit(setCropField(size, rect, field, value, ratio));
  };

  const onScreen = { width: shown.width * scale, height: shown.height * scale };
  const handles = HANDLES.filter(({ handle }) => {
    if (handle.length === 2) return true;
    if (ratio) return false;
    return handle === 'n' || handle === 's'
      ? onScreen.width >= EDGE_HANDLE_ROOM
      : onScreen.height >= EDGE_HANDLE_ROOM;
  });
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-4 border-t border-line pt-5">
      <figure>
        <div
          ref={outer}
          className="overflow-hidden rounded-control border border-line bg-surface-2"
        >
          <div
            ref={frame}
            className="relative overflow-auto overscroll-contain"
            style={{ height: frameHeight }}
          >
            <div className="relative" style={{ width: contentWidth, height: contentHeight }}>
              <div
                ref={stage}
                className="absolute bg-checker select-none"
                style={{ left: stageLeft, top: stageTop, width: stageWidth, height: stageHeight }}
              >
                {src && (
                  <img
                    src={src}
                    alt=""
                    draggable={false}
                    onLoad={() => setLoaded(true)}
                    onError={() => (direct ? setBroken(true) : setMade({ error: 'decode-failed' }))}
                    className="absolute inset-0 size-full"
                    // Close up, show the real pixels, so edges can be placed exactly.
                    style={{ imageRendering: scale >= 2 ? 'pixelated' : undefined }}
                  />
                )}
                {!loaded && !failed && (
                  <div className="absolute inset-0 grid place-items-center">
                    <Spinner label="Loading the image" />
                  </div>
                )}
                {failed && (
                  <p className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-on-danger-soft">
                    {errorMessage(failed)}
                  </p>
                )}
                {/* The parts that will be cut off, dimmed. */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <div
                    className="absolute shadow-[0_0_0_9999px_var(--backdrop)]"
                    style={placed(shown, size)}
                  />
                </div>
                <div
                  ref={box}
                  tabIndex={0}
                  role="group"
                  aria-roledescription="crop box"
                  aria-label={`Crop box on ${item.file.name}`}
                  aria-describedby={hintId}
                  onPointerDown={(e) => begin(e, null)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                  onKeyDown={onKeyDown}
                  className="absolute cursor-move touch-none border border-on-primary ring-1 ring-primary/80"
                  style={placed(shown, size)}
                >
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0">
                    <span className="absolute inset-y-0 left-1/3 w-px bg-on-primary/40" />
                    <span className="absolute inset-y-0 left-2/3 w-px bg-on-primary/40" />
                    <span className="absolute inset-x-0 top-1/3 h-px bg-on-primary/40" />
                    <span className="absolute inset-x-0 top-2/3 h-px bg-on-primary/40" />
                  </span>
                  {handles.map(({ handle, place, cursor }) => (
                    <span
                      key={handle}
                      aria-hidden="true"
                      data-handle={handle}
                      onPointerDown={(e) => begin(e, handle)}
                      className={cx(
                        'absolute grid size-8 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center pointer-coarse:size-11',
                        place,
                        cursor,
                      )}
                    >
                      <span
                        className={cx(
                          'block rounded-full border-2 border-primary bg-on-primary shadow-card',
                          handle.length === 2
                            ? 'size-3.5'
                            : handle === 'n' || handle === 's'
                              ? 'h-2.5 w-5'
                              : 'h-5 w-2.5',
                        )}
                      />
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <figcaption className="mt-2 flex items-baseline justify-between gap-3 text-xs text-fg-muted tabular-nums">
          <span className="min-w-0 truncate" title={item.file.name}>
            {item.file.name}
          </span>
          <span className="shrink-0 font-medium text-fg">{dims(shown.width, shown.height)} px</span>
        </figcaption>
      </figure>
      <p id={hintId} className="text-xs leading-5 text-fg-subtle">
        Drag the box or its handles. With the box selected, the arrow keys move it (hold Shift for
        bigger steps), and + and − resize it.
      </p>
      <p role="status" className="sr-only">
        {spoken}
      </p>

      <Range
        id={`${id}-zoom`}
        label="Zoom"
        min={100}
        max={400}
        step={25}
        value={Math.round(zoom * 100)}
        onChange={(value) => setZoom(value / 100)}
        valueLabel={`${Math.round(zoom * 100)}%`}
      />

      <fieldset onBlur={() => setTyped({})}>
        <legend className="mb-1.5 text-sm font-medium text-fg">Crop in pixels</legend>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(({ field, label }) => (
            <NumberField
              key={field}
              id={`${id}-${field}`}
              label={label}
              suffix="px"
              step={1}
              min={field === 'x' || field === 'y' ? 0 : 1}
              value={typed[field] ?? shown[field]}
              onChange={(value) => typeField(field, value)}
            />
          ))}
        </div>
      </fieldset>

      {onShare && (
        <Button variant="outline" block onClick={onShare}>
          <Images aria-hidden="true" />
          Use this crop for all images
        </Button>
      )}
    </div>
  );
}
