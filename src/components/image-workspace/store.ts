// Client-only module: the image workspace's state, kept outside React so files and results
// survive client-side navigation between pages.
import { CancelledError, getEngine } from '@/lib/image/engine';
import { ImageError, toErrorCode } from '@/lib/image/errors';
import { LIMITS } from '@/lib/image/limits';
import { outputFileName } from '@/lib/image/naming';
import { SNIFF_BYTES, readImageInfo } from '@/lib/image/sniff';
import type { ImageInfo, Notice, Operation, OutputSettings } from '@/lib/image/types';
import {
  claimName,
  codeDidNotLoad,
  neighbourId,
  resultFiles,
  summarize,
  type Incoming,
  type LoadState,
  type WorkspaceItem,
} from './session';

export type Stage = 'edit' | 'results';
export type ViewMode = 'grid' | 'list';

export interface Session {
  tool: string;
  items: WorkspaceItem[];
  settings: unknown;
  stage: Stage;
  selectedId: string | null;
  view: ViewMode;
  /** Results ticked for "Download selected". */
  checked: string[];
  /** What "Clear all" removed, until Undo or the next change. */
  undo: { items: WorkspaceItem[]; stage: Stage } | null;
  /** Files from a dropped folder that turned out not to be images. */
  skipped: number;
}

/** A readable file, ready to be turned into a job. */
export interface ReadyItem {
  id: string;
  file: File;
  info: ImageInfo;
  width: number;
  height: number;
  /** The file itself, for an <img>; null when the browser can't show it (HEIC, mostly). */
  fileUrl: string | null;
  /** A small upright copy, from any format. */
  thumbUrl: string;
  /** Its own settings, or null for the shared ones. */
  custom: object | null;
}

export interface BuiltJob {
  operations: Operation[];
  output: OutputSettings;
  /** Added to the file name before the extension, such as "-1080x1080". */
  suffix: string;
  notices?: Notice[];
}

export type JobBuilder = (item: ReadyItem) => BuiltJob;

const UNDO_MS = 10_000;

const sessions = new Map<string, Session>();
const listeners = new Set<() => void>();
const undoTimers = new Map<string, ReturnType<typeof setTimeout>>();
/** Download names claimed in each tool's current run. */
const claimed = new Map<string, Set<string>>();
let nextId = 0;

function emit() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSession(tool: string): Session | null {
  return sessions.get(tool) ?? null;
}

function ensure(tool: string, defaults: unknown): Session {
  let session = sessions.get(tool);
  if (!session) {
    session = {
      tool,
      items: [],
      settings: defaults,
      stage: 'edit',
      selectedId: null,
      view: 'grid',
      checked: [],
      undo: null,
      skipped: 0,
    };
    sessions.set(tool, session);
  }
  return session;
}

function update(tool: string, fn: (s: Session) => Session) {
  const session = sessions.get(tool);
  if (!session) return;
  sessions.set(tool, fn(session));
  emit();
}

/** Changes one item, wherever it is (also in the undo buffer, so an undone clear stays current). */
function updateItem(tool: string, id: string, fn: (item: WorkspaceItem) => WorkspaceItem) {
  update(tool, (s) => {
    const map = (items: WorkspaceItem[]) =>
      items.some((i) => i.id === id) ? items.map((i) => (i.id === id ? fn(i) : i)) : items;
    const items = map(s.items);
    const undo = s.undo && { ...s.undo, items: map(s.undo.items) };
    return items === s.items && undo?.items === s.undo?.items ? s : { ...s, items, undo };
  });
}

function findItem(tool: string, id: string): WorkspaceItem | undefined {
  const s = sessions.get(tool);
  return s?.items.find((i) => i.id === id) ?? s?.undo?.items.find((i) => i.id === id);
}

function revoke(item: WorkspaceItem) {
  if (item.load.status === 'ready') {
    URL.revokeObjectURL(item.load.thumbUrl);
    if (item.load.fileUrl) URL.revokeObjectURL(item.load.fileUrl);
  }
  dropResult(item);
}

function dropResult(item: WorkspaceItem) {
  if (!item.result) return;
  URL.revokeObjectURL(item.result.url);
  if (item.result.thumbUrl) URL.revokeObjectURL(item.result.thumbUrl);
}

/** Ends the undo window for good: what was cleared is freed. */
function finishUndo(tool: string) {
  clearTimeout(undoTimers.get(tool));
  undoTimers.delete(tool);
  const s = sessions.get(tool);
  if (!s?.undo) return;
  for (const item of s.undo.items) {
    getEngine().cancel(item.id);
    revoke(item);
  }
  update(tool, (x) => ({ ...x, undo: null }));
}

async function readInfo(file: File): Promise<ImageInfo | null> {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  const info = readImageInfo(head, file.size);
  // A long GIF may only show its second frame further in.
  if (info?.format === 'gif' && !info.animated && file.size > SNIFF_BYTES) {
    return readImageInfo(new Uint8Array(await file.arrayBuffer())) ?? info;
  }
  return info;
}

async function loadItem(tool: string, id: string, file: File) {
  const setLoad = (load: LoadState) => updateItem(tool, id, (i) => ({ ...i, load }));
  if (file.size > LIMITS.maxFileBytes) return setLoad({ status: 'error', code: 'file-too-large' });
  let info: ImageInfo | null = null;
  try {
    info = await readInfo(file);
  } catch {
    return setLoad({ status: 'error', code: 'decode-failed' });
  }
  if (!info) {
    const item = findItem(tool, id);
    if (item?.quiet) {
      update(tool, (s) => ({
        ...s,
        items: s.items.filter((i) => i.id !== id),
        skipped: s.skipped + 1,
      }));
      return;
    }
    return setLoad({ status: 'error', code: 'unsupported-format' });
  }
  updateItem(tool, id, (i) => ({ ...i, info }));
  try {
    const probe = await getEngine().probe(id, file, info);
    if (!findItem(tool, id)) return;
    const thumbUrl = URL.createObjectURL(probe.thumbnail);
    const fileUrl = probe.displayable ? URL.createObjectURL(file) : null;
    setLoad({ status: 'ready', width: probe.width, height: probe.height, thumbUrl, fileUrl });
  } catch (error) {
    if (error instanceof CancelledError) return;
    setLoad({ status: 'error', code: toErrorCode(error) });
  }
}

/** Adds files to a tool's workspace and starts reading them. */
export function addFiles(tool: string, defaults: unknown, incoming: readonly Incoming[]) {
  if (incoming.length === 0) return;
  const session = ensure(tool, defaults);
  if (session.undo) finishUndo(tool);
  const items: WorkspaceItem[] = incoming.map(({ file, fromFolder }) => ({
    id: `img-${(++nextId).toString(36)}`,
    file,
    info: null,
    load: { status: 'reading' },
    job: { status: 'ready' },
    result: null,
    quiet: fromFolder,
    custom: null,
  }));
  update(tool, (s) => ({
    ...s,
    items: [...s.items, ...items],
    stage: 'edit',
    selectedId: s.selectedId ?? items[0]!.id,
    skipped: 0,
  }));
  for (const item of items) void loadItem(tool, item.id, item.file);
}

/** Reads again the files that failed only because the tool's code didn't load. */
export function retryLoads(tool: string) {
  const stalled = sessions.get(tool)?.items.filter(codeDidNotLoad) ?? [];
  for (const item of stalled) {
    updateItem(tool, item.id, (i) => ({ ...i, load: { status: 'reading' } }));
    void loadItem(tool, item.id, item.file);
  }
}

export function removeItem(tool: string, id: string) {
  const s = sessions.get(tool);
  const item = s?.items.find((i) => i.id === id);
  if (!s || !item) return;
  getEngine().cancel(id);
  revoke(item);
  const selectedId = s.selectedId === id ? neighbourId(s.items, id) : s.selectedId;
  update(tool, (x) => ({
    ...x,
    items: x.items.filter((i) => i.id !== id),
    selectedId,
    checked: x.checked.filter((c) => c !== id),
  }));
}

/** Removes every file, with Undo for 10 seconds ("Clear all" and "Start over"). */
export function clearAll(tool: string) {
  const s = sessions.get(tool);
  if (!s || s.items.length === 0) return;
  if (s.undo) finishUndo(tool);
  getEngine().cancelProcessing(s.items.map((i) => i.id));
  update(tool, (x) => ({
    ...x,
    undo: { items: x.items, stage: x.stage },
    items: [],
    stage: 'edit',
    selectedId: null,
    checked: [],
    skipped: 0,
  }));
  undoTimers.set(
    tool,
    setTimeout(() => finishUndo(tool), UNDO_MS),
  );
}

export function undoClear(tool: string) {
  const s = sessions.get(tool);
  if (!s?.undo) return;
  clearTimeout(undoTimers.get(tool));
  undoTimers.delete(tool);
  // Jobs that were running when the files were cleared were cancelled: offer them again.
  const items = s.undo.items.map((i) =>
    i.job.status === 'queued' || i.job.status === 'working'
      ? { ...i, job: { status: 'cancelled' as const } }
      : i,
  );
  update(tool, (x) => ({
    ...x,
    items,
    stage: s.undo!.stage,
    undo: null,
    selectedId: items[0]?.id ?? null,
  }));
}

export function select(tool: string, id: string) {
  update(tool, (s) => (s.selectedId === id ? s : { ...s, selectedId: id }));
}

export function setView(tool: string, view: ViewMode) {
  update(tool, (s) => ({ ...s, view }));
}

export function setSettings(tool: string, settings: unknown) {
  update(tool, (s) => ({ ...s, settings }));
}

export function toggleChecked(tool: string, id: string) {
  update(tool, (s) => ({
    ...s,
    checked: s.checked.includes(id) ? s.checked.filter((c) => c !== id) : [...s.checked, id],
  }));
}

export function setChecked(tool: string, ids: string[]) {
  update(tool, (s) => ({ ...s, checked: ids }));
}

export function dismissSkipped(tool: string) {
  update(tool, (s) => ({ ...s, skipped: 0 }));
}

/** Gives one file settings of its own ("Custom"), or changes them. */
export function setItemSettings(tool: string, id: string, settings: object) {
  updateItem(tool, id, (i) => ({ ...i, custom: settings }));
}

/** Puts one file back on the shared settings. */
export function resetItemSettings(tool: string, id: string) {
  updateItem(tool, id, (i) => (i.custom ? { ...i, custom: null } : i));
}

/** One file's own settings become the shared ones, and no file keeps settings of its own. */
export function shareItemSettings(tool: string, id: string) {
  const settings = findItem(tool, id)?.custom;
  if (!settings) return;
  update(tool, (s) => ({
    ...s,
    settings,
    items: s.items.map((i) => (i.custom ? { ...i, custom: null } : i)),
  }));
}

/**
 * "Continue with": the finished results of `from` become the files of `to`, in place of any it
 * had, named as they would download. They count as handed on, so closing the tab doesn't warn
 * about them. A tool that had no session gets one without settings, so its page uses its own
 * defaults. Returns how many were sent.
 */
export function sendResults(from: string, to: string): number {
  const source = sessions.get(from);
  const incoming = source ? resultFiles(source.items) : [];
  if (!source || incoming.length === 0) return 0;
  markDownloaded(
    from,
    source.items.filter((i) => i.job.status === 'done').map((i) => i.id),
  );
  const target = sessions.get(to);
  if (target) {
    if (target.undo) finishUndo(to);
    for (const item of target.items) {
      getEngine().cancel(item.id);
      revoke(item);
    }
    update(to, (s) => ({ ...s, items: [], selectedId: null, checked: [], skipped: 0 }));
  }
  addFiles(to, undefined, incoming);
  return incoming.length;
}

/** The file as a tool sees it, once it has been read; null before that or if it can't be. */
export function readyItem(item: WorkspaceItem | undefined): ReadyItem | null {
  if (!item || item.load.status !== 'ready' || !item.info) return null;
  return {
    id: item.id,
    file: item.file,
    info: item.info,
    width: item.load.width,
    height: item.load.height,
    fileUrl: item.load.fileUrl,
    thumbUrl: item.load.thumbUrl,
    custom: item.custom,
  };
}

async function runItem(tool: string, id: string, build: JobBuilder) {
  const item = findItem(tool, id);
  const ready = item && readyItem(item);
  if (!ready) return;
  let built: BuiltJob;
  try {
    built = build(ready);
  } catch (error) {
    updateItem(tool, id, (i) => ({ ...i, job: { status: 'error', code: toErrorCode(error) } }));
    return;
  }
  try {
    const result = await getEngine().process(
      id,
      {
        file: ready.file,
        info: ready.info,
        size: { width: ready.width, height: ready.height },
        operations: built.operations,
        output: built.output,
        notices: built.notices,
      },
      {
        onStart: () =>
          updateItem(tool, id, (i) => ({ ...i, job: { status: 'working', progress: 0 } })),
        onProgress: (progress) =>
          updateItem(tool, id, (i) => ({ ...i, job: { status: 'working', progress } })),
      },
    );
    if (!findItem(tool, id)) return;
    let names = claimed.get(tool);
    if (!names) claimed.set(tool, (names = new Set()));
    const name = claimName(names, outputFileName(ready.file.name, built.suffix, result.format));
    const url = URL.createObjectURL(result.blob);
    const thumbUrl = result.thumbnail ? URL.createObjectURL(result.thumbnail) : undefined;
    updateItem(tool, id, (i) => {
      dropResult(i);
      return {
        ...i,
        job: { status: 'done', ...result },
        result: { url, thumbUrl, name, downloaded: false },
      };
    });
  } catch (error) {
    if (error instanceof CancelledError) {
      updateItem(tool, id, (i) => ({ ...i, job: { status: 'cancelled' } }));
      return;
    }
    const suggestion = error instanceof ImageError ? error.suggestion : undefined;
    updateItem(tool, id, (i) => ({
      ...i,
      job: { status: 'error', code: toErrorCode(error), suggestion },
    }));
  }
}

/** Starts the tool's action on every readable file. */
export function run(tool: string, build: JobBuilder) {
  const s = sessions.get(tool);
  if (!s) return;
  if (s.undo) finishUndo(tool);
  claimed.set(tool, new Set());
  const ids = s.items.filter((i) => i.load.status === 'ready').map((i) => i.id);
  update(tool, (x) => ({
    ...x,
    stage: 'results',
    checked: [],
    items: x.items.map((i) => {
      dropResult(i);
      return ids.includes(i.id)
        ? { ...i, job: { status: 'queued' }, result: null }
        : { ...i, result: null };
    }),
    selectedId: ids.includes(x.selectedId ?? '') ? x.selectedId : (ids[0] ?? x.selectedId),
  }));
  ensureUnloadWarning();
  for (const id of ids) void runItem(tool, id, build);
}

/** Runs one file again (after an error or a cancel). */
export function retry(tool: string, id: string, build: JobBuilder) {
  updateItem(tool, id, (i) => ({ ...i, job: { status: 'queued' } }));
  void runItem(tool, id, build);
}

export function cancelRun(tool: string) {
  const s = sessions.get(tool);
  if (!s) return;
  getEngine().cancelProcessing(
    s.items.filter((i) => i.job.status === 'queued' || i.job.status === 'working').map((i) => i.id),
  );
}

/** "Change settings": back to editing with the same files; results are let go. */
export function backToEdit(tool: string) {
  cancelRun(tool);
  update(tool, (s) => ({
    ...s,
    stage: 'edit',
    checked: [],
    items: s.items.map((i) => {
      dropResult(i);
      return { ...i, job: { status: 'ready' }, result: null };
    }),
  }));
}

export function markDownloaded(tool: string, ids: readonly string[]) {
  update(tool, (s) => ({
    ...s,
    items: s.items.map((i) =>
      ids.includes(i.id) && i.result ? { ...i, result: { ...i.result, downloaded: true } } : i,
    ),
  }));
}

export function hasUndownloadedResults(): boolean {
  for (const s of sessions.values()) if (summarize(s.items).undownloaded > 0) return true;
  return false;
}

let unloadWarning = false;

/** Asks before the tab closes, only while results exist that were never downloaded. */
function ensureUnloadWarning() {
  if (unloadWarning || typeof window === 'undefined') return;
  unloadWarning = true;
  window.addEventListener('beforeunload', (event) => {
    if (!hasUndownloadedResults()) return;
    event.preventDefault();
    // Older Chrome and Android WebViews show the prompt only when returnValue is set.
    event.returnValue = '';
  });
}
