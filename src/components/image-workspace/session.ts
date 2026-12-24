import type { ErrorCode, ImageInfo, JobState } from '@/lib/image/types';

/** Pure workspace data and helpers (no React, no DOM), shared by the store and the views. */

export type LoadState =
  | { status: 'reading' }
  | {
      status: 'ready';
      /** Upright size. */
      width: number;
      height: number;
      thumbUrl: string;
      /** Object URL of the file itself, for the before/after slider; null when the browser can't
       *  show it (a HEIC outside Safari). */
      fileUrl: string | null;
    }
  | { status: 'error'; code: ErrorCode };

export interface ItemResult {
  /** Object URL of the result (revoked when the item goes). */
  url: string;
  thumbUrl?: string;
  /** Unique download name, fixed when the job finished. */
  name: string;
  downloaded: boolean;
}

/** A file the visitor added. One from inside a dropped folder is skipped quietly if it is not an image. */
export interface Incoming {
  file: File;
  fromFolder: boolean;
}

export interface WorkspaceItem {
  id: string;
  file: File;
  info: ImageInfo | null;
  load: LoadState;
  job: JobState;
  result: ItemResult | null;
  /** Came from a dropped folder: drop it silently if it turns out not to be an image. */
  quiet: boolean;
  /** The file's own settings ("Custom"), in the tool's settings type; null for the shared ones. */
  custom: object | null;
}

export interface Summary {
  total: number;
  readable: number;
  reading: number;
  unreadable: number;
  queued: number;
  working: number;
  done: number;
  failed: number;
  cancelled: number;
  /** Something is queued or working. */
  active: boolean;
  /** Overall progress of the run, 0–1. */
  progress: number;
  inputBytes: number;
  /** Input size of the finished files, to compare with `outputBytes`. */
  doneInputBytes: number;
  outputBytes: number;
  /** Finished results not yet downloaded, saved or shared. */
  undownloaded: number;
}

/**
 * A file that couldn't be read because the tool's own code didn't load (offline, or the site was
 * updated since the page loaded): nothing is wrong with the file, so trying again may work.
 */
export function codeDidNotLoad(item: WorkspaceItem): boolean {
  return item.load.status === 'error' && item.load.code === 'codec-unavailable';
}

export function summarize(items: readonly WorkspaceItem[]): Summary {
  const s: Summary = {
    total: items.length,
    readable: 0,
    reading: 0,
    unreadable: 0,
    queued: 0,
    working: 0,
    done: 0,
    failed: 0,
    cancelled: 0,
    active: false,
    progress: 0,
    inputBytes: 0,
    doneInputBytes: 0,
    outputBytes: 0,
    undownloaded: 0,
  };
  let inRun = 0;
  let finished = 0;
  for (const item of items) {
    s.inputBytes += item.file.size;
    if (item.load.status === 'ready') s.readable++;
    else if (item.load.status === 'reading') s.reading++;
    else s.unreadable++;
    const job = item.job;
    if (job.status !== 'ready') inRun++;
    switch (job.status) {
      case 'queued':
        s.queued++;
        break;
      case 'working':
        s.working++;
        finished += job.progress;
        break;
      case 'done':
        s.done++;
        finished += 1;
        s.doneInputBytes += item.file.size;
        s.outputBytes += job.blob.size;
        if (item.result && !item.result.downloaded) s.undownloaded++;
        break;
      case 'error':
        s.failed++;
        finished += 1;
        break;
      case 'cancelled':
        s.cancelled++;
        finished += 1;
        break;
    }
  }
  s.active = s.queued + s.working > 0;
  s.progress = inRun === 0 ? 0 : finished / inRun;
  return s;
}

/** The settings a file uses: its own, or the shared ones. */
export function settingsFor<S>(item: Pick<WorkspaceItem, 'custom'>, shared: S): S {
  return (item.custom ?? shared) as S;
}

/**
 * What stops the run, in words: the first problem with settings a file uses. The shared ones are
 * checked while any file uses them; a file's own are named after it.
 */
export function settingsProblem<S>(
  items: readonly WorkspaceItem[],
  shared: S,
  validate: (settings: S) => string | null,
): string | null {
  if (items.length === 0 || items.some((i) => !i.custom)) {
    const problem = validate(shared);
    if (problem) return problem;
  }
  for (const item of items) {
    if (!item.custom || item.load.status !== 'ready') continue;
    const problem = validate(item.custom as S);
    if (problem) return `${item.file.name}: ${problem}`;
  }
  return null;
}

/** Finished results as files for another tool ("Continue with"), named as they download. */
export function resultFiles(items: readonly WorkspaceItem[]): Incoming[] {
  return items.flatMap((i) =>
    i.job.status === 'done' && i.result
      ? [
          {
            file: new File([i.job.blob], i.result.name, {
              type: i.job.blob.type,
              lastModified: Date.now(),
            }),
            fromFolder: false,
          },
        ]
      : [],
  );
}

/** How much smaller the result is, in whole percent; negative when it grew. */
export function savedPercent(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.round((1 - after / before) * 100);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  const fmt = (v: number) =>
    new Intl.NumberFormat('en-US', { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
  if (kb < 1024) return `${fmt(kb)} KB`;
  return `${fmt(kb / 1024)} MB`;
}

/** Claims a unique name (ignoring case) in `taken`, adding -2, -3… to repeats. */
export function claimName(taken: Set<string>, name: string): string {
  const key = (n: string) => n.normalize('NFC').toLowerCase();
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let i = 1; ; i++) {
    const candidate = i === 1 ? name : `${stem}-${i}${ext}`;
    if (!taken.has(key(candidate))) {
      taken.add(key(candidate));
      return candidate;
    }
  }
}

/** The item that should be selected when `id` leaves the list. */
export function neighbourId(items: readonly WorkspaceItem[], id: string): string | null {
  const i = items.findIndex((it) => it.id === id);
  if (i === -1 || items.length <= 1) return null;
  return (items[i + 1] ?? items[i - 1])!.id;
}
