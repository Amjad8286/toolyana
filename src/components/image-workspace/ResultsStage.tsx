/* eslint-disable @next/next/no-img-element -- results are local blob: URLs, which next/image cannot optimise */

import {
  ArrowLeft,
  CircleAlert,
  Download,
  FolderDown,
  RotateCcw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { ContinueWith } from '@/components/files/ContinueWith';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { formatBytes, sizeChange } from '@/lib/files/bytes';
import {
  canSaveToFolder,
  canShareFiles,
  downloadBlob,
  saveToFolder,
  shareFiles,
  toFiles,
} from '@/lib/files/download';
import { zipFiles } from '@/lib/files/zip';
import { errorMessage, missedTarget, noticeMessage } from '@/lib/image/errors';
import { FORMATS, INPUT_LABELS } from '@/lib/image/formats';
import type { JobDone } from '@/lib/image/types';
import { kilobytes } from '@/lib/image/words';
import { BeforeAfter } from './BeforeAfter';
import { CONTINUE_TOOLS } from './continue-tools';
import { ViewToggle, gridClass } from './EditStage';
import { ResultCard, dims } from './FileCard';
import { summarize, type Summary, type WorkspaceItem } from './session';
import {
  leaveResults,
  sendResults,
  backToEdit,
  cancelRun,
  clearAll,
  markDownloaded,
  select,
  setChecked,
  toggleChecked,
  type Session,
} from './store';
import type { ToolDefinition } from './tool';

type Finished = WorkspaceItem & { job: JobDone; result: NonNullable<WorkspaceItem['result']> };

const isFinished = (item: WorkspaceItem): item is Finished =>
  item.job.status === 'done' && item.result !== null;
const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const entries = (items: readonly Finished[]) =>
  items.map((i) => ({ name: i.result.name, blob: i.job.blob }));

function OverallProgress({ summary }: { summary: Summary }) {
  const percent = Math.round(summary.progress * 100);
  return (
    <div
      role="progressbar"
      aria-label="Overall progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2 overflow-hidden rounded-full bg-surface-2"
    >
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

/** The selected result in full: the comparison, the numbers, and anything to know about it. */
function Details({ item, onRetry }: { item: WorkspaceItem; onRetry: () => void }) {
  const { job, load } = item;
  const before = load.status === 'ready' ? load : null;
  if (job.status === 'done' && item.result && before) {
    // The slider only compares like with like: the same picture, in the same proportions.
    const sameShape = Math.abs(job.width / job.height - before.width / before.height) < 0.01;
    const original = sameShape ? before.fileUrl : null;
    const label = item.result.name;
    return (
      <div className="space-y-4">
        {original ? (
          <BeforeAfter
            before={original}
            after={item.result.url}
            width={job.width}
            height={job.height}
            label={label}
          />
        ) : (
          <div
            className="relative mx-auto max-h-[28rem] max-w-full overflow-hidden rounded-control border border-line bg-checker"
            style={{ aspectRatio: `${job.width} / ${job.height}` }}
          >
            <img
              src={item.result.url}
              alt={`Result: ${label}`}
              className="absolute inset-0 size-full object-contain"
              draggable={false}
            />
          </div>
        )}
        <div>
          <p className="truncate font-medium text-fg" title={label}>
            {label}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm tabular-nums">
            <dt className="text-fg-muted">Before</dt>
            <dd className="text-fg">
              {dims(before.width, before.height)} · {formatBytes(item.file.size)}
              {item.info && ` · ${INPUT_LABELS[item.info.format]}`}
            </dd>
            <dt className="text-fg-muted">After</dt>
            <dd className="text-fg">
              {dims(job.width, job.height)} · {formatBytes(job.blob.size)} ·{' '}
              {FORMATS[job.format].label}
            </dd>
          </dl>
        </div>
        {job.notices.length > 0 && (
          <ul className="space-y-1.5 text-sm text-fg-muted">
            {job.notices.map((notice) => (
              <li key={notice.code} className="rounded-control bg-surface-2 px-3 py-2">
                {noticeMessage(notice)}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (job.status === 'error' || job.status === 'cancelled') {
    return (
      <div className="space-y-3">
        <p className="truncate font-medium text-fg" title={item.file.name}>
          {item.file.name}
        </p>
        <p className="text-sm text-on-danger-soft">
          {job.status === 'error'
            ? errorMessage(job.code, job.suggestion)
            : 'Cancelled before it was finished.'}
        </p>
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }
  if (job.status === 'ready' && load.status === 'error') {
    return (
      <div className="space-y-2">
        <p className="truncate font-medium text-fg">{item.file.name}</p>
        <p className="text-sm text-on-danger-soft">{errorMessage(load.code)}</p>
      </div>
    );
  }
  return (
    <p className="text-sm text-fg-muted">
      Choose a finished image to compare it with the original.
    </p>
  );
}

export function ResultsStage<S>({
  tool,
  session,
  onRetry,
  canFocus,
}: {
  tool: ToolDefinition<S>;
  session: Session;
  onRetry: (ids: readonly string[]) => void;
  /** False on the page's first render, so a restored session doesn't pull focus. */
  canFocus: () => boolean;
}) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState<'zip' | 'zip-selected' | 'folder' | 'share' | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const { items, view, checked } = session;
  const summary = summarize(items);
  const inRun = items.filter((i) => i.job.status !== 'ready');
  const finished = items.filter(isFinished);
  const retryable = items.filter((i) => i.job.status === 'error' || i.job.status === 'cancelled');
  const selectedItem = items.find((i) => i.id === session.selectedId) ?? finished[0] ?? items[0];
  const picked = finished.filter((i) => checked.includes(i.id));
  const several = finished.length > 1;
  // Shown from the start of a run of several, so the list doesn't move down when two are done.
  const picking = inRun.length > 1;
  const allDone = !summary.active && finished.length === inRun.length;

  // Checked on one file: the share sheet takes images or it doesn't.
  const shareable =
    !summary.active && finished.length > 0 && canShareFiles(toFiles(entries(finished.slice(0, 1))));
  const folder = canSaveToFolder();

  // The button that started the run is gone: put focus on the heading, so keyboard and screen
  // reader users land on the results. Once, when the stage opens.
  const focusHeading = useEffectEvent(() => {
    if (canFocus() && (document.activeElement === document.body || !document.activeElement))
      heading.current?.focus();
  });
  useEffect(() => focusHeading(), []);

  const exif = finished.filter((i) => i.info?.hasExif && !i.job.keptOriginal);
  const gps = exif.filter((i) => i.info?.hasGps).length;
  // One run shares its settings, so every image missed the same size.
  const misses = finished.map((i) => missedTarget(i.job.notices)).filter((b) => b !== undefined);

  async function zip(list: readonly Finished[], kind: 'zip' | 'zip-selected') {
    setBusy(kind);
    setMessage(null);
    try {
      downloadBlob(await zipFiles(entries(list)), `${tool.zipName}.zip`);
      markDownloaded(
        tool.id,
        list.map((i) => i.id),
      );
    } catch {
      setMessage({
        tone: 'danger',
        text: 'The ZIP couldn’t be made. Download the images one at a time instead.',
      });
    } finally {
      setBusy(null);
    }
  }

  function downloadOne(item: Finished) {
    downloadBlob(item.job.blob, item.result.name);
    markDownloaded(tool.id, [item.id]);
  }

  async function toFolder() {
    setBusy('folder');
    setMessage(null);
    try {
      const saved = await saveToFolder(entries(finished));
      if (saved !== null) {
        markDownloaded(
          tool.id,
          finished.map((i) => i.id),
        );
        setMessage({
          tone: 'success',
          text: `Saved ${count(saved, 'image', 'images')} to the folder.`,
        });
      }
    } catch {
      setMessage({
        tone: 'danger',
        text: 'The images couldn’t be saved to that folder. Try Download instead.',
      });
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy('share');
    setMessage(null);
    try {
      if (await shareFiles(toFiles(entries(finished))))
        markDownloaded(
          tool.id,
          finished.map((i) => i.id),
        );
    } catch {
      setMessage({ tone: 'danger', text: 'Sharing didn’t work here. Try Download instead.' });
    } finally {
      setBusy(null);
    }
  }

  const primary =
    finished.length === 0 ? null : finished.length === 1 && inRun.length === 1 ? (
      <Button size="lg" block onClick={() => downloadOne(finished[0]!)}>
        <Download aria-hidden="true" />
        Download
      </Button>
    ) : (
      <Button
        size="lg"
        block
        disabled={summary.active || busy !== null}
        onClick={() => zip(finished, 'zip')}
      >
        <Download aria-hidden="true" />
        {busy === 'zip'
          ? 'Making the ZIP…'
          : allDone
            ? 'Download all (ZIP)'
            : `Download ${count(finished.length, 'image', 'images')} (ZIP)`}
      </Button>
    );

  const title = summary.active
    ? tool.busyLabel(inRun.length, (session.settings ?? tool.defaults) as S)
    : `${count(finished.length, 'image', 'images')} ${tool.doneVerb}`;

  return (
    <div className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <section aria-labelledby={headingId} className="min-w-0">
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                ref={heading}
                id={headingId}
                tabIndex={-1}
                className="font-display text-lg font-semibold text-fg outline-none"
              >
                {title}
              </h2>
              <p className="text-sm text-fg-muted tabular-nums">
                {summary.done.toLocaleString('en-US')} of {inRun.length.toLocaleString('en-US')}{' '}
                done
                {summary.failed > 0 && ` · ${summary.failed.toLocaleString('en-US')} failed`}
                {summary.cancelled > 0 &&
                  ` · ${summary.cancelled.toLocaleString('en-US')} cancelled`}
              </p>
            </div>
            {/* On a phone the buttons always get their own row: if they wrapped only while
                Cancel shows, the list would jump up when the batch ends. */}
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              <ViewToggle tool={tool.id} view={view} />
              {summary.active ? (
                <Button size="sm" variant="outline" onClick={() => cancelRun(tool.id)}>
                  <X aria-hidden="true" />
                  Cancel
                </Button>
              ) : (
                retryable.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onRetry(retryable.map((i) => i.id))}
                  >
                    <RotateCcw aria-hidden="true" />
                    Try {count(retryable.length, 'image', 'images')} again
                  </Button>
                )
              )}
            </div>
          </div>
          {/* Kept when the batch is done, full, so nothing below moves up. */}
          <OverallProgress summary={summary} />
        </div>

        {picking && (
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="text-fg-muted tabular-nums">
              {picked.length > 0
                ? `${picked.length} selected`
                : 'Select images to download only some'}
            </span>
            {/* Until two are done there is nothing to choose between. */}
            <button
              type="button"
              disabled={!several}
              className="min-h-9 rounded-control px-1 font-medium text-on-accent-soft hover:underline disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:no-underline pointer-coarse:min-h-11"
              onClick={() =>
                setChecked(
                  tool.id,
                  picked.length === finished.length ? [] : finished.map((i) => i.id),
                )
              }
            >
              {several && picked.length === finished.length ? 'Select none' : 'Select all'}
            </button>
          </div>
        )}

        <ul aria-label="Results" className={gridClass(view)}>
          {items.map((item) => (
            <ResultCard
              key={item.id}
              item={item}
              view={view}
              selected={item.id === selectedItem?.id}
              onSelect={() => select(tool.id, item.id)}
              checked={checked.includes(item.id)}
              onCheck={several ? () => toggleChecked(tool.id, item.id) : undefined}
              onDownload={() => isFinished(item) && downloadOne(item)}
              onRetry={() => onRetry([item.id])}
            />
          ))}
        </ul>
      </section>

      <aside aria-label="Download" className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="space-y-4 rounded-card border border-line bg-surface p-5 shadow-card">
          {finished.length > 0 && (
            <p className="text-sm text-fg tabular-nums">
              <span className="font-semibold">Total: </span>
              {sizeChange(summary.doneInputBytes, summary.outputBytes)}
            </p>
          )}
          {misses.length > 0 && (
            <p className="flex gap-2 text-sm text-fg-muted">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4.5 shrink-0 text-on-warning-soft"
              />
              <span>
                {count(misses.length, 'image', 'images')} couldn’t get under {kilobytes(misses[0]!)}
                . Select {misses.length === 1 ? 'it' : 'one'} to see why.
              </span>
            </p>
          )}
          {exif.length > 0 && (
            <p className="flex gap-2 text-sm text-fg-muted">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 size-4.5 shrink-0 text-on-success-soft"
              />
              <span>
                Hidden camera details were removed from {count(exif.length, 'photo', 'photos')}
                {gps > 0 && `, and the location from ${gps.toLocaleString('en-US')}`}. Safer to
                share.
              </span>
            </p>
          )}
          <div className="hidden space-y-2 lg:block">
            {primary}
            {/* One line in both, so nothing under it moves when the batch ends. */}
            {inRun.length > 1 && finished.length > 0 && (
              <p className="text-xs text-fg-muted">
                {summary.active
                  ? 'The ZIP is ready when all are done.'
                  : 'Or download them one at a time.'}
              </p>
            )}
          </div>
          {several && picked.length > 0 && (
            <Button
              block
              variant="outline"
              disabled={summary.active || busy !== null}
              onClick={() => zip(picked, 'zip-selected')}
            >
              <Download aria-hidden="true" />
              {busy === 'zip-selected'
                ? 'Making the ZIP…'
                : `Download ${picked.length} selected (ZIP)`}
            </Button>
          )}
          {(folder || shareable) && finished.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {folder && (
                <Button
                  variant="outline"
                  disabled={summary.active || busy !== null}
                  onClick={toFolder}
                  className="flex-1"
                >
                  <FolderDown aria-hidden="true" />
                  {busy === 'folder' ? 'Saving…' : 'Save to folder'}
                </Button>
              )}
              {shareable && (
                <Button
                  variant="outline"
                  disabled={busy !== null}
                  onClick={share}
                  className="flex-1"
                >
                  <Share2 aria-hidden="true" />
                  Share
                </Button>
              )}
            </div>
          )}
          {message && (
            <Alert tone={message.tone} className="py-2.5">
              {message.text}
            </Alert>
          )}
          {finished.length > 0 && (
            <ContinueWith
              tools={CONTINUE_TOOLS.filter(({ id }) => id !== tool.id)}
              these={
                finished.length === 1
                  ? 'this image'
                  : `these ${finished.length.toLocaleString('en-US')} images`
              }
              ready={!summary.active}
              onSend={(to) => (to.outside ? leaveResults : sendResults)(tool.id, to.id)}
            />
          )}
          <div
            className={cx(
              'flex flex-wrap gap-2',
              finished.length > 0 && 'border-t border-line pt-4',
            )}
          >
            <Button variant="ghost" size="sm" onClick={() => backToEdit(tool.id)}>
              <ArrowLeft aria-hidden="true" />
              Change settings
            </Button>
            <Button variant="ghost" size="sm" onClick={() => clearAll(tool.id)}>
              <RotateCcw aria-hidden="true" />
              Start over
            </Button>
          </div>
        </div>

        {selectedItem && (
          <section
            aria-label="Selected image"
            className="rounded-card border border-line bg-surface p-5 shadow-card"
          >
            <Details item={selectedItem} onRetry={() => onRetry([selectedItem.id])} />
          </section>
        )}
      </aside>

      {(primary || summary.active) && (
        <div
          data-sticky-actions
          className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
        >
          {summary.active ? (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-medium text-fg tabular-nums">
                  {summary.done.toLocaleString('en-US')} of {inRun.length.toLocaleString('en-US')}{' '}
                  done
                </p>
                <OverallProgress summary={summary} />
              </div>
              <Button variant="outline" onClick={() => cancelRun(tool.id)}>
                Cancel
              </Button>
            </div>
          ) : (
            primary
          )}
        </div>
      )}
    </div>
  );
}
