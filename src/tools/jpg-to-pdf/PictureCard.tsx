/* eslint-disable @next/next/no-img-element -- pictures are local blob: URLs, which next/image cannot optimise */

import { CircleAlert, GripVertical, LoaderCircle, RotateCw, X } from 'lucide-react';
import type { PointerEvent } from 'react';
import { MoveButtons } from '@/components/pdf-workspace/MoveButtons';
import { IconButton } from '@/components/ui/IconButton';
import { cx } from '@/components/ui/cx';
import { formatBytes } from '@/lib/files/bytes';
import type { PagePlan } from '@/lib/pdf/paper';
import type { PictureItem, Turn } from './logic';

const n = (value: number) => value.toLocaleString('en-US');

/** The page as it will be: the paper with the picture in its place. */
function PageSketch({ plan, src, turn }: { plan: PagePlan; src: string; turn: Turn }) {
  const { page, image } = plan;
  const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;
  const sideways = turn % 180 !== 0;
  return (
    <span className="[container-type:size] grid size-full place-items-center">
      <span
        className="relative overflow-hidden rounded-xs border border-line-strong/50 bg-paper"
        style={{
          width: `min(100cqw, 100cqh * ${page.width / page.height})`,
          aspectRatio: `${page.width} / ${page.height}`,
        }}
      >
        <span
          className="[container-type:size] absolute"
          style={{
            left: percent(image.x, page.width),
            top: percent(page.height - image.y - image.height, page.height),
            width: percent(image.width, page.width),
            height: percent(image.height, page.height),
          }}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            decoding="async"
            className="absolute top-1/2 left-1/2 max-w-none"
            style={{
              width: sideways ? '100cqh' : '100cqw',
              height: sideways ? '100cqw' : '100cqh',
              transform: `translate(-50%, -50%) rotate(${turn}deg)`,
            }}
          />
        </span>
      </span>
    </span>
  );
}

/** One image: the page it makes, and buttons to turn, move and remove it. */
export function PictureCard({
  item,
  plan,
  index,
  count,
  held,
  onGrab,
  onTurn,
  onMove,
  onRemove,
}: {
  item: PictureItem;
  /** Null while the image can't be read. */
  plan: PagePlan | null;
  index: number;
  count: number;
  held: boolean;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  onTurn: () => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { file, load, options } = item;
  const several = count > 1;
  return (
    <li
      className={cx(
        'flex flex-col rounded-card border bg-surface p-2',
        held ? 'border-accent shadow-pop' : 'border-line shadow-card',
        load.status === 'error' && 'border-on-danger-soft/40',
      )}
    >
      <div className="mb-1 flex items-center gap-1">
        {several && (
          <span
            aria-hidden="true"
            data-grip
            onPointerDown={onGrab}
            className={cx(
              'grid size-8 shrink-0 touch-none place-items-center rounded-control text-fg-subtle select-none hover:bg-surface-2 hover:text-fg pointer-coarse:size-11',
              held ? 'cursor-grabbing' : 'cursor-grab',
            )}
          >
            <GripVertical className="size-5" />
          </span>
        )}
        <p
          className={cx(
            'min-w-0 flex-1 truncate text-sm text-fg-muted tabular-nums',
            !several && 'pl-1',
          )}
        >
          Page {n(index + 1)}
        </p>
        <IconButton label={`Remove ${file.name}`} size="sm" onClick={onRemove}>
          <X />
        </IconButton>
      </div>
      {/* A finger scrolls the page here, and drags by the grip. A mouse can take it anywhere. */}
      <div
        onPointerDown={(event) => several && event.pointerType === 'mouse' && onGrab(event)}
        className={cx(
          'h-44 rounded-control bg-surface-2 p-3 sm:h-48',
          several && (held ? 'cursor-grabbing' : 'pointer-fine:cursor-grab'),
        )}
      >
        {load.status === 'ready' && plan ? (
          <PageSketch plan={plan} src={load.facts.thumbUrl} turn={options.turn} />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-full place-items-center text-fg-subtle [&_svg]:size-7"
          >
            {load.status === 'reading' ? (
              <LoaderCircle className="animate-spin motion-reduce:animate-none" />
            ) : (
              <CircleAlert className="text-on-danger-soft" />
            )}
          </span>
        )}
      </div>
      <div className="px-1 pt-2">
        <p className="truncate text-sm font-medium text-fg" title={file.name}>
          {file.name}
        </p>
        <p className="text-xs leading-5 text-fg-muted tabular-nums">
          {load.status === 'ready' && `${n(load.facts.width)} × ${n(load.facts.height)} · `}
          {load.status === 'reading' && 'Reading… · '}
          {formatBytes(file.size)}
        </p>
        {load.status === 'error' && (
          <p className="text-xs leading-5 text-on-danger-soft">{load.message}</p>
        )}
      </div>
      <div className="mt-auto flex items-center pt-1">
        {load.status === 'ready' && (
          <IconButton label={`Turn ${file.name} to the right`} size="sm" onClick={onTurn}>
            <RotateCw />
          </IconButton>
        )}
        {several && (
          <MoveButtons
            name={file.name}
            index={index}
            count={count}
            direction="across"
            onMove={onMove}
          />
        )}
      </div>
    </li>
  );
}
