import type { Incoming } from '@/components/files/collect';
import { warnBeforeUnload } from '@/components/files/unload';
import { CancelledError } from '@/lib/files/pool';
import type { Size } from '@/lib/image/types';

/**
 * A PDF tool's files and results, kept outside React so they survive moving between pages. Each
 * tool has one, made when its code loads. `F` is what reading a file tells about it, `O` a file's
 * own options and `S` the tool's settings.
 */

/** How reading a file ended. */
export type Loaded<F> =
  | { status: 'ready'; facts: F }
  /** It needs its password. `wrong`: the one given doesn't open it. `trying`: one is being tried. */
  | { status: 'locked'; wrong: boolean; trying?: boolean }
  | {
      status: 'error';
      message: string;
      /** "kind": not the kind of file this tool takes. "code": the tool's own code didn't load. */
      why: 'kind' | 'code' | 'file';
    };

export interface Item<F, O> {
  id: string;
  file: File;
  /** From a dropped folder: left out without a word if it isn't the kind of file the tool takes. */
  quiet: boolean;
  load: Loaded<F> | { status: 'reading' };
  /** The password that opened it. In memory only, for as long as the file is here. */
  password?: string;
  options: O;
}

/** A finished file. */
export interface Made {
  name: string;
  blob: Blob;
  /** What opens it, if it still needs a password. */
  password?: string;
  /** The size of each of its pages, in points. */
  sizes: readonly Size[];
  /** A small picture of it. A PDF does without: its pages are drawn when they are seen. */
  picture?: Blob;
  /** What it is, in place of "12 pages · 4.2 MB". */
  detail?: string;
  /** Something to know about this file in particular. */
  note?: string;
}

export type Run =
  | { status: 'idle' }
  | { status: 'working'; progress: number }
  | { status: 'failed'; message: string }
  | { status: 'done'; files: Made[]; saved: boolean };

export interface State<F, O, S> {
  items: readonly Item<F, O>[];
  settings: S;
  run: Run;
  /** What "Clear all" took away, until Undo, the next change or ten seconds. */
  undo: { items: readonly Item<F, O>[]; run: Run } | null;
  /** Files from a folder that were left out, or the one file used of several dropped. */
  notice: { skipped: number } | { onlyOne: string } | null;
}

export interface Kind<F, O, S> {
  /** False for a tool that works on one file at a time: a new file takes the old one's place. */
  multiple: boolean;
  settings: S;
  /** What a new file starts with. */
  options: O;
  /** Whether a file looks right by its name, to choose one of several. */
  likely?: (file: File) => boolean;
  read: (file: File, options: { password?: string; signal: AbortSignal }) => Promise<Loaded<F>>;
  /** Lets go of what is kept about a file, such as its pictures. */
  release: (item: Item<F, O>) => void;
}

export interface Job {
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

/** A failed run, in words for the visitor. */
export class RunFailed extends Error {}

const UNKNOWN = 'Something went wrong. Try again.';
const UNDO_MS = 10_000;
const IDLE: Run = { status: 'idle' };
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

let nextId = 0;

export class Workspace<F, O, S> {
  private state: State<F, O, S>;
  private readonly listeners = new Set<() => void>();
  private readonly reading = new Map<string, AbortController>();
  private running: AbortController | undefined;
  private undoTimer: ReturnType<typeof setTimeout> | undefined;
  /** Passwords that opened a file, the latest first. A year of statements often shares one. */
  private passwords: string[] = [];

  constructor(private readonly kind: Kind<F, O, S>) {
    this.state = { items: [], settings: kind.settings, run: IDLE, undo: null, notice: null };
  }

  readonly getState = () => this.state;

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** Whether finished files are here that were never saved. */
  get unsaved(): boolean {
    return this.state.run.status === 'done' && !this.state.run.saved;
  }

  add(incoming: readonly Incoming[]) {
    if (incoming.length === 0) return;
    const { multiple, likely = () => true, options } = this.kind;
    const taken = multiple ? incoming : [incoming.find(({ file }) => likely(file)) ?? incoming[0]!];
    const items = taken.map(({ file, fromFolder }): Item<F, O> => ({
      id: `file-${(++nextId).toString(36)}`,
      file,
      quiet: fromFolder,
      load: { status: 'reading' },
      options,
    }));
    this.know(...taken.flatMap(({ password }) => password ?? []));
    this.finishUndo();
    if (!multiple) this.state.items.forEach((item) => this.release(item));
    this.edit({
      items: multiple ? [...this.state.items, ...items] : items,
      notice: taken.length < incoming.length ? { onlyOne: taken[0]!.file.name } : null,
    });
    for (const item of items) void this.read(item);
  }

  /** Puts these files in place of all there are, as when another tool hands over its results. */
  replace(incoming: readonly Incoming[]) {
    this.finishUndo();
    this.state.items.forEach((item) => this.release(item));
    this.edit({ items: [], notice: null });
    this.add(incoming);
  }

  /** Reads again the files that failed only because the tool's own code didn't load. */
  retry() {
    const stalled = this.state.items.filter(
      (i) => i.load.status === 'error' && i.load.why === 'code',
    );
    for (const item of stalled) {
      this.updateItem(item.id, { load: { status: 'reading' } });
      void this.read(item);
    }
  }

  unlock(id: string, password: string) {
    const item = this.find(id);
    if (!item) return;
    // Still locked, so the field it was typed in stays where it is.
    this.updateItem(id, { load: { status: 'locked', wrong: false, trying: true } });
    void this.read(item, password);
  }

  remove(id: string) {
    const item = this.find(id);
    if (!item) return;
    this.edit({ items: this.state.items.filter((i) => i.id !== id) });
    this.release(item);
  }

  /** Moves a file to a place in the list, from 0. */
  move(id: string, to: number) {
    const item = this.find(id);
    if (!item) return;
    const items = this.state.items.filter((i) => i.id !== id);
    items.splice(Math.max(0, Math.min(to, items.length)), 0, item);
    this.edit({ items });
  }

  /** Sorts by name the way people count: "page 2" before "page 10". */
  sortByName() {
    this.edit({
      items: [...this.state.items].sort((a, b) => byName.compare(a.file.name, b.file.name)),
    });
  }

  setOptions(id: string, options: O) {
    this.edit({ items: this.state.items.map((i) => (i.id === id ? { ...i, options } : i)) });
  }

  setSettings(settings: S) {
    this.edit({ settings });
  }

  dismissNotice() {
    this.set({ notice: null });
  }

  /** Takes every file away, with ten seconds to undo it. */
  clear() {
    const { items, run } = this.state;
    if (items.length === 0) return;
    this.finishUndo();
    this.edit({
      items: [],
      notice: null,
      undo: { items, run: run.status === 'done' ? run : IDLE },
    });
    this.undoTimer = setTimeout(() => this.finishUndo(), UNDO_MS);
  }

  undoClear() {
    const { undo } = this.state;
    if (!undo) return;
    clearTimeout(this.undoTimer);
    this.set({ ...undo, undo: null });
  }

  /** Makes the tool's files. One run at a time: a new one takes the old one's place. */
  async start(make: (job: Job) => Promise<Made[]>) {
    this.finishUndo();
    this.running?.abort();
    const { signal } = (this.running = new AbortController());
    warnBeforeUnload(this.isUnsaved);
    this.set({ run: { status: 'working', progress: 0 } });
    let run: Run;
    try {
      const files = await make({
        signal,
        onProgress: (progress) => {
          if (!signal.aborted) this.set({ run: { status: 'working', progress } });
        },
      });
      run = { status: 'done', files, saved: false };
    } catch (error) {
      run =
        error instanceof CancelledError
          ? IDLE
          : { status: 'failed', message: error instanceof RunFailed ? error.message : UNKNOWN };
    }
    if (!signal.aborted) this.set({ run });
  }

  /** Stops the run and goes back to the files as they were. */
  cancel() {
    this.edit({});
  }

  /** From the results back to the files. The results are let go. */
  back() {
    this.edit({});
  }

  markSaved() {
    const { run } = this.state;
    if (run.status === 'done') this.set({ run: { ...run, saved: true } });
  }

  private readonly isUnsaved = () => this.unsaved;

  private set(change: Partial<State<F, O, S>>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  /** A change by the visitor: what was being made from the old state, or said about it, goes. */
  private edit(change: Partial<State<F, O, S>>) {
    this.running?.abort();
    this.running = undefined;
    this.set({ run: IDLE, ...change });
  }

  private find(id: string): Item<F, O> | undefined {
    return this.state.items.find((i) => i.id === id);
  }

  /** Changes a file wherever it is, also among the cleared ones, so an undo brings it back as it is now. */
  private updateItem(id: string, change: Partial<Item<F, O>>) {
    const map = (items: readonly Item<F, O>[]) =>
      items.map((i) => (i.id === id ? { ...i, ...change } : i));
    const { items, undo } = this.state;
    this.set({ items: map(items), undo: undo && { ...undo, items: map(undo.items) } });
  }

  private async read(item: Item<F, O>, typed?: string) {
    this.reading.get(item.id)?.abort();
    const controller = new AbortController();
    this.reading.set(item.id, controller);
    const { signal } = controller;
    let load: Loaded<F>;
    let password = typed;
    try {
      load = await this.kind.read(item.file, { password, signal });
      if (load.status === 'locked' && typed === undefined) {
        const opened = await this.tryKnown(item, this.passwords, signal);
        if (opened) ({ load, password } = opened);
      }
    } catch {
      load = { status: 'error', message: UNKNOWN, why: 'file' };
    }
    if (signal.aborted) return;
    this.reading.delete(item.id);

    if (item.quiet && load.status === 'error' && load.why === 'kind') {
      const { notice, items } = this.state;
      this.set({
        items: items.filter((i) => i.id !== item.id),
        notice: { skipped: (notice && 'skipped' in notice ? notice.skipped : 0) + 1 },
      });
      return;
    }
    this.updateItem(item.id, { load, password: load.status === 'ready' ? password : undefined });
    if (typed !== undefined && load.status !== 'locked') this.shareWithOthers(typed);
  }

  private async tryKnown(item: Item<F, O>, passwords: readonly string[], signal: AbortSignal) {
    for (const password of passwords) {
      const load = await this.kind.read(item.file, { password, signal });
      if (load.status !== 'locked') return { load, password };
    }
    return null;
  }

  /** Keeps passwords to try on the files that come next. */
  private know(...passwords: string[]) {
    this.passwords = [...new Set([...passwords, ...this.passwords])];
  }

  /** A password that opened one file is tried on the others, without a word if it doesn't fit. */
  private shareWithOthers(password: string) {
    this.know(password);
    for (const item of this.state.items) {
      if (item.load.status !== 'locked') continue;
      const controller = new AbortController();
      this.reading.set(item.id, controller);
      void this.tryKnown(item, [password], controller.signal).then(
        (opened) => {
          if (opened && !controller.signal.aborted) this.updateItem(item.id, opened);
        },
        () => {},
      );
    }
  }

  private release(item: Item<F, O>) {
    this.reading.get(item.id)?.abort();
    this.reading.delete(item.id);
    this.kind.release(item);
  }

  /** Ends the time to undo: what was cleared is let go. */
  private finishUndo() {
    clearTimeout(this.undoTimer);
    const { undo } = this.state;
    if (!undo) return;
    undo.items.forEach((item) => this.release(item));
    this.set({ undo: null });
  }
}
