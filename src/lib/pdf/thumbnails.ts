import { PdfError } from './errors';
import type { PdfSource } from './protocol';

/**
 * Small pictures of pages, drawn when they come into view. One page is drawn at a time, so the
 * page stays quick to scroll and only one canvas is in memory.
 */

/** A file that is open and can draw its pages. */
export interface Drawer {
  /** Draws a page (from 0), or fails if it can't be drawn in a reasonable time. */
  draw: (page: number) => Promise<Blob>;
  close: () => void;
}

/** The picture's address. Undefined until it is drawn, and null if it can't be. */
export type Thumbnail = string | null | undefined;

interface Wanted {
  file: string;
  page: number;
  picture: Thumbnail;
  /** It failed only because PDF.js didn't load, so it is worth asking for again. */
  retry: boolean;
  watchers: Set<() => void>;
}

interface OpenFile {
  source: PdfSource;
  pages: Map<number, Wanted>;
}

/** An open file keeps the parts of it that were read, so only a few stay open. */
const MOST_OPEN = 3;
const CLOSE_AFTER_MS = 30_000;

export class Thumbnails {
  private readonly files = new Map<string, OpenFile>();
  /** Pages to draw, in the order they were asked for. */
  private readonly waiting = new Set<Wanted>();
  /** Open files, the one used longest ago first. */
  private readonly drawers = new Map<string, Promise<Drawer>>();
  private drawing = false;
  private idle: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly open: (source: PdfSource) => Promise<Drawer>) {}

  peek(file: string, page: number): Thumbnail {
    return this.files.get(file)?.pages.get(page)?.picture;
  }

  /**
   * Asks for a page's picture, and says when `peek` has news of it. Call what this returns when
   * the picture is out of view: a page nobody wants any more isn't drawn.
   */
  watch(file: string, source: PdfSource, page: number, onChange: () => void): () => void {
    let known = this.files.get(file);
    if (!known) this.files.set(file, (known = { source, pages: new Map() }));
    let wanted = known.pages.get(page);
    if (!wanted) {
      wanted = { file, page, picture: undefined, retry: false, watchers: new Set() };
      known.pages.set(page, wanted);
    }
    const entry = wanted;
    // Its own function each time, so the same one can watch from two places.
    const watcher = () => onChange();
    entry.watchers.add(watcher);
    if (entry.picture === undefined || (entry.picture === null && entry.retry)) {
      this.waiting.add(entry);
      void this.work();
    }
    return () => {
      entry.watchers.delete(watcher);
      if (entry.watchers.size === 0) this.waiting.delete(entry);
    };
  }

  /** Lets go of a file: its pictures, its waiting pages and the open file. */
  drop(file: string) {
    const known = this.files.get(file);
    if (!known) return;
    this.files.delete(file);
    for (const wanted of known.pages.values()) {
      this.waiting.delete(wanted);
      wanted.watchers.clear();
      if (wanted.picture) URL.revokeObjectURL(wanted.picture);
    }
    this.close(file);
  }

  private async work() {
    if (this.drawing) return;
    this.drawing = true;
    clearTimeout(this.idle);
    for (let next = first(this.waiting); next; next = first(this.waiting)) {
      this.waiting.delete(next);
      await this.draw(next);
    }
    this.drawing = false;
    this.idle = setTimeout(() => this.closeAll(), CLOSE_AFTER_MS);
  }

  private async draw(wanted: Wanted) {
    const known = this.files.get(wanted.file);
    if (!known) return;
    let picture: Thumbnail = null;
    wanted.retry = false;
    try {
      const drawer = await this.drawerFor(wanted.file, known.source);
      picture = URL.createObjectURL(await drawer.draw(wanted.page));
    } catch (error) {
      const code = error instanceof PdfError ? error.code : null;
      wanted.retry = code === 'code-unavailable';
      // Every open file was in the worker that died.
      if (code === 'out-of-memory') this.closeAll();
      else if (code) this.close(wanted.file);
    }
    if (this.files.get(wanted.file) !== known) {
      // The file was removed meanwhile.
      if (picture) URL.revokeObjectURL(picture);
      return;
    }
    wanted.picture = picture;
    // It may have been asked for again meanwhile.
    this.waiting.delete(wanted);
    for (const watcher of [...wanted.watchers]) watcher();
  }

  private drawerFor(file: string, source: PdfSource): Promise<Drawer> {
    let drawer = this.drawers.get(file);
    this.drawers.delete(file);
    while (this.drawers.size >= MOST_OPEN) this.close(first(this.drawers.keys())!);
    drawer ??= this.open(source);
    this.drawers.set(file, drawer);
    return drawer;
  }

  private close(file: string) {
    const drawer = this.drawers.get(file);
    this.drawers.delete(file);
    drawer?.then(
      ({ close }) => close(),
      () => {},
    );
  }

  private closeAll() {
    for (const file of [...this.drawers.keys()]) this.close(file);
  }
}

function first<T>(items: Iterable<T>): T | undefined {
  for (const item of items) return item;
  return undefined;
}
