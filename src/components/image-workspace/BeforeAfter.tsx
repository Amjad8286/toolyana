/* eslint-disable @next/next/no-img-element -- both images are local blob: URLs, which next/image cannot optimise */

import { ChevronsLeftRight } from 'lucide-react';
import { useId, useRef, useState, type PointerEvent } from 'react';
import { cx } from '@/components/ui/cx';

/**
 * The original over the result, split by a handle. Drag it, or press anywhere to move it there
 * (one pointer, no drag needed), or use the arrow keys: a native range input underneath does
 * the keyboard and screen reader part.
 */
export function BeforeAfter({
  before,
  after,
  width,
  height,
  label,
  fill = false,
}: {
  before: string;
  after: string;
  width: number;
  height: number;
  /** Names the image for screen readers. */
  label: string;
  /** Fills a box its parent sizes, instead of sizing itself up to 28rem tall. */
  fill?: boolean;
}) {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  const moveTo = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPosition(Math.round(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100))));
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    moveTo(e.clientX);
  };

  return (
    <div
      ref={box}
      onPointerDown={down}
      onPointerMove={(e) => dragging && moveTo(e.clientX)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      className={cx(
        'relative cursor-ew-resize touch-pan-y overflow-hidden bg-checker select-none',
        // Filling a box, the box draws the focus ring: it would be clipped here.
        fill
          ? 'size-full'
          : 'mx-auto max-h-[28rem] max-w-full rounded-control border border-line outline-offset-2 outline-ring has-[input:focus-visible]:outline-2',
      )}
      style={fill ? undefined : { aspectRatio: `${width} / ${height}` }}
    >
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label={`Compare the original and the result: ${label}`}
        aria-valuetext={`${position}% original`}
        className="sr-only"
      />
      <img
        src={after}
        alt={`Result: ${label}`}
        draggable={false}
        className="absolute inset-0 size-full object-contain"
      />
      <img
        src={before}
        alt=""
        draggable={false}
        className="absolute inset-0 size-full object-contain"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0"
        style={{ left: `${position}%` }}
      >
        <div className="absolute inset-y-0 -left-px w-0.5 bg-surface shadow-pop" />
        <div className="absolute top-1/2 -left-5.5 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-fg shadow-pop">
          <ChevronsLeftRight className="size-5" />
        </div>
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 left-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-fg"
      >
        Original
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 right-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-fg"
      >
        Result
      </span>
    </div>
  );
}
