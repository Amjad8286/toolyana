/**
 * Files from the picker, a drop (folders included) or a paste. Browser only. Nothing is read
 * here beyond the folder listing: the files stay where they are until the engine opens them.
 */

/**
 * A file the visitor added. One from inside a dropped folder is skipped quietly if it is not the
 * kind the tool takes.
 */
export interface Incoming {
  file: File;
  fromFolder: boolean;
  /** What opens it, when it comes from another tool that knows. In memory only. */
  password?: string;
}

/** Folders deeper than this are not opened (a dropped home folder, a link loop). */
const MAX_DEPTH = 16;

/** Hidden files such as .DS_Store are never what the visitor meant. */
const isHidden = (name: string) => name.startsWith('.');

/** A directory's entries; readEntries returns them in batches until an empty one. */
function readEntries(dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = dir.createReader();
  const all: FileSystemEntry[] = [];
  return new Promise((resolve, reject) => {
    const next = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) return resolve(all);
        all.push(...batch);
        next();
      }, reject);
    next();
  });
}

const fileOf = (entry: FileSystemFileEntry) =>
  new Promise<File>((resolve, reject) => entry.file(resolve, reject));

async function walk(entry: FileSystemEntry, out: File[], depth: number): Promise<void> {
  if (isHidden(entry.name)) return;
  if (entry.isFile) {
    out.push(await fileOf(entry as FileSystemFileEntry));
  } else if (entry.isDirectory && depth < MAX_DEPTH) {
    for (const child of await readEntries(entry as FileSystemDirectoryEntry)) {
      await walk(child, out, depth + 1).catch(() => {});
    }
  }
}

export function hasFiles(data: DataTransfer | null): boolean {
  return !!data && Array.from(data.types).includes('Files');
}

/**
 * The files in a drop. Call it during the drop event: the browser empties the DataTransfer
 * afterwards. Files found inside folders are marked, so others among them are skipped quietly.
 */
export function collectDrop(data: DataTransfer): Promise<Incoming[]> {
  const direct: File[] = [];
  const folders: FileSystemDirectoryEntry[] = [];
  for (const item of Array.from(data.items)) {
    if (item.kind !== 'file') continue;
    const entry = item.webkitGetAsEntry?.();
    if (entry?.isDirectory) {
      folders.push(entry as FileSystemDirectoryEntry);
      continue;
    }
    const file = item.getAsFile();
    if (file) direct.push(file);
  }
  if (data.items.length === 0) direct.push(...Array.from(data.files));

  return (async () => {
    const inFolders: File[] = [];
    for (const folder of folders) await walk(folder, inFolders, 0).catch(() => {});
    return [
      ...direct.map((file) => ({ file, fromFolder: false })),
      ...inFolders.map((file) => ({ file, fromFolder: true })),
    ];
  })();
}

export function collectList(list: FileList | null): Incoming[] {
  return Array.from(list ?? [], (file) => ({ file, fromFolder: false }));
}

/** True when a paste or key press is meant for a text field, not for the workspace. */
export function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  return (
    target instanceof HTMLInputElement &&
    !['checkbox', 'radio', 'button', 'range', 'color', 'file'].includes(target.type)
  );
}
