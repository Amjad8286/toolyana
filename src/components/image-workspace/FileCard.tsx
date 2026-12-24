/* eslint-disable @next/next/no-img-element -- thumbnails are local blob: URLs, which next/image cannot optimise */

import { Ban, Check, CircleAlert, Clock, Download, LoaderCircle, RotateCcw, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { cx } from '@/components/ui/cx';
import { errorMessage, missedTarget } from '@/lib/image/errors';
import { FORMATS, INPUT_LABELS } from '@/lib/image/formats';
import { kilobytes } from '@/lib/image/words';
import { formatBytes, savedPercent, type WorkspaceItem } from './session';
import type { ViewMode } from './store';

const n = (value: number) => value.toLocaleString('en-US');
export const dims = (width: number, height: number) => `${n(width)} × ${n(height)}`;

/** The card shell: a selectable area (show this file) plus the card's own controls. */
function Shell({
  view,
  selected,
  onSelect,
  thumb,
  title,
  meta,
  status,
  corner,
  actions,
}: {
  view: ViewMode;
  selected: boolean;
  onSelect: () => void;
  thumb: ReactNode;
  title: string;
  meta: ReactNode;
  status?: ReactNode;
  /** A control over the thumbnail's corner (grid) or at the row's end (list). */
  corner?: ReactNode;
  actions?: ReactNode;
}) {
  const list = view === 'list';
  const select = (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cx(
        'min-w-0 rounded-control text-left',
        list ? 'flex w-full items-center gap-3' : 'block w-full',
      )}
    >
      <span className={cx('block shrink-0', list && 'w-16')}>{thumb}</span>
      <span className={cx('block min-w-0', list ? 'flex-1' : 'mt-2 px-1')}>
        <span className="sr-only">Show </span>
        <span className="block truncate text-sm font-medium text-fg" title={title}>
          {title}
        </span>
        <span className="block text-xs leading-5 text-fg-muted tabular-nums">{meta}</span>
      </span>
    </button>
  );
  return (
    <li
      className={cx(
        'relative rounded-card border bg-surface p-2 shadow-card transition-colors duration-150 motion-reduce:transition-none',
        selected ? 'border-accent ring-2 ring-ring/30' : 'border-line hover:border-line-strong/50',
        list ? 'flex items-center gap-2' : 'flex flex-col',
      )}
    >
      {list ? (
        <>
          <div className="min-w-0 flex-1">
            {select}
            {status && <div className="mt-1 pl-19 text-xs leading-5">{status}</div>}
          </div>
          {actions}
          {corner}
        </>
      ) : (
        <>
          {select}
          {status && <div className="mt-1 px-1 text-xs leading-5">{status}</div>}
          {actions && <div className="mt-auto px-1 pt-2">{actions}</div>}
          {corner && <div className="absolute top-3 right-3">{corner}</div>}
        </>
      )}
    </li>
  );
}

function Thumb({
  src,
  view,
  dim,
  children,
}: {
  src?: string;
  view: ViewMode;
  dim?: boolean;
  children?: ReactNode;
}) {
  return (
    <span
      className={cx(
        'relative grid place-items-center overflow-hidden rounded-control bg-checker',
        view === 'list' ? 'aspect-square' : 'aspect-[4/3]',
      )}
    >
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className={cx('absolute inset-0 size-full object-contain', dim && 'opacity-50')}
        />
      )}
      {children}
    </span>
  );
}

const fileMeta = (item: WorkspaceItem) =>
  item.load.status === 'ready'
    ? `${dims(item.load.width, item.load.height)} · ${formatBytes(item.file.size)}`
    : formatBytes(item.file.size);

/** A file waiting in the edit stage. */
export function EditCard({
  item,
  view,
  selected,
  onSelect,
  onRemove,
}: {
  item: WorkspaceItem;
  view: ViewMode;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const { load } = item;
  const thumb = (
    <Thumb src={load.status === 'ready' ? load.thumbUrl : undefined} view={view}>
      {load.status === 'reading' && (
        <LoaderCircle
          aria-hidden="true"
          className="absolute size-6 animate-spin text-fg-subtle motion-reduce:animate-none"
        />
      )}
      {load.status === 'error' && (
        <CircleAlert aria-hidden="true" className="absolute size-7 text-on-danger-soft" />
      )}
    </Thumb>
  );
  let status: ReactNode = null;
  if (load.status === 'reading') status = <span className="text-fg-muted">Reading…</span>;
  else if (load.status === 'error')
    status = <p className="text-on-danger-soft">{errorMessage(load.code)}</p>;
  else if (item.info?.animated)
    status = <p className="text-fg-muted">Animated: only the first frame is used.</p>;
  if (item.custom)
    status = (
      <>
        <Badge tone="accent">
          Custom<span className="sr-only"> settings</span>
        </Badge>
        {status}
      </>
    );
  return (
    <Shell
      view={view}
      selected={selected}
      onSelect={onSelect}
      thumb={thumb}
      title={item.file.name}
      meta={fileMeta(item)}
      status={status}
      corner={
        <IconButton
          label={`Remove ${item.file.name}`}
          size="sm"
          onClick={onRemove}
          className={cx(view === 'grid' && 'bg-surface/90 shadow-card backdrop-blur-sm')}
        >
          <X />
        </IconButton>
      }
    />
  );
}

/** One file's state in the results stage. Status is always said in words, never by colour alone. */
function ResultStatus({ item }: { item: WorkspaceItem }) {
  const { job, load } = item;
  switch (job.status) {
    case 'queued':
      return <Badge icon={<Clock aria-hidden="true" />}>Waiting</Badge>;
    case 'working':
      return (
        <div className="flex items-center gap-2">
          <Badge
            tone="accent"
            icon={
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            }
          >
            Working
          </Badge>
          <div
            role="progressbar"
            aria-label={`${item.file.name} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(job.progress * 100)}
            className="h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${Math.round(job.progress * 100)}%` }}
            />
          </div>
        </div>
      );
    case 'done': {
      // The size asked for comes first: this is the smallest it could make, but still over it.
      const over = missedTarget(job.notices);
      if (over !== undefined) {
        return (
          <Badge tone="warning" icon={<CircleAlert aria-hidden="true" />}>
            Done · over {kilobytes(over)}
          </Badge>
        );
      }
      const saved = savedPercent(item.file.size, job.blob.size);
      return (
        <Badge tone="success" icon={<Check aria-hidden="true" />}>
          {job.keptOriginal ? 'Already optimised' : saved > 0 ? `Done · ${saved}% smaller` : 'Done'}
        </Badge>
      );
    }
    case 'error':
      return (
        <div className="space-y-1">
          <Badge tone="warning" icon={<CircleAlert aria-hidden="true" />}>
            Failed
          </Badge>
          <p className="text-on-danger-soft">{errorMessage(job.code, job.suggestion)}</p>
        </div>
      );
    case 'cancelled':
      return <Badge icon={<Ban aria-hidden="true" />}>Cancelled</Badge>;
    case 'ready':
      // Not part of the run: it could not be opened.
      return load.status === 'error' ? (
        <div className="space-y-1">
          <Badge tone="warning" icon={<CircleAlert aria-hidden="true" />}>
            Skipped
          </Badge>
          <p className="text-on-danger-soft">{errorMessage(load.code)}</p>
        </div>
      ) : (
        <Badge>Not started</Badge>
      );
  }
}

/** A file in the results stage: progress, then its new size and a download, or why it failed. */
export function ResultCard({
  item,
  view,
  selected,
  onSelect,
  checked,
  onCheck,
  onDownload,
  onRetry,
}: {
  item: WorkspaceItem;
  view: ViewMode;
  selected: boolean;
  onSelect: () => void;
  /** Present when several results can be picked for a ZIP. */
  checked?: boolean;
  onCheck?: () => void;
  onDownload: () => void;
  onRetry: () => void;
}) {
  const { job, result, load } = item;
  const done = job.status === 'done' ? job : null;
  const src = result?.thumbUrl ?? (load.status === 'ready' ? load.thumbUrl : undefined);
  const name = result?.name ?? item.file.name;
  // The same three parts before and after, so the line wraps alike and the card keeps its height.
  const meta = done
    ? `${dims(done.width, done.height)} · ${formatBytes(done.blob.size)} · ${FORMATS[done.format].label}`
    : `${fileMeta(item)}${item.info ? ` · ${INPUT_LABELS[item.info.format]}` : ''}`;
  const canRetry = job.status === 'error' || job.status === 'cancelled';
  return (
    <Shell
      view={view}
      selected={selected}
      onSelect={onSelect}
      thumb={<Thumb src={src} view={view} dim={!done} />}
      title={name}
      meta={meta}
      status={<ResultStatus item={item} />}
      corner={
        onCheck && done ? (
          <label
            className={cx(
              'grid size-9 cursor-pointer place-items-center rounded-control pointer-coarse:size-11',
              view === 'grid' && 'bg-surface/90 shadow-card backdrop-blur-sm',
            )}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={onCheck}
              aria-label={`Select ${name}`}
              className="size-4.5 accent-primary"
            />
          </label>
        ) : undefined
      }
      actions={
        done ? (
          <Button
            size="sm"
            variant="outline"
            onClick={onDownload}
            aria-label={`Download ${name}`}
            className={cx(view === 'grid' && 'w-full')}
          >
            <Download aria-hidden="true" />
            <span className={cx(view === 'list' && 'max-sm:sr-only')}>Download</span>
          </Button>
        ) : canRetry ? (
          <Button
            size="sm"
            variant="outline"
            onClick={onRetry}
            aria-label={`Try ${item.file.name} again`}
            className={cx(view === 'grid' && 'w-full')}
          >
            <RotateCcw aria-hidden="true" />
            <span className={cx(view === 'list' && 'max-sm:sr-only')}>Try again</span>
          </Button>
        ) : job.status === 'queued' || job.status === 'working' ? (
          // Holds the Download button's place, so the card doesn't grow when it's done. Hidden
          // (visibility), it can't be seen, reached or read out.
          <Button
            size="sm"
            variant="outline"
            className={cx('invisible', view === 'grid' && 'w-full')}
          >
            <Download aria-hidden="true" />
            <span className={cx(view === 'list' && 'max-sm:sr-only')}>Download</span>
          </Button>
        ) : undefined
      }
    />
  );
}
