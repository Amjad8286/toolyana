/** Ways to get results off the page and onto the device. Browser only. */

export interface NamedBlob {
  name: string;
  blob: Blob;
}

/** Saves one file through the browser's downloads. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  // Safari starts the download after the click returns; give it time before freeing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

interface DirectoryHandle {
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<{
    createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
  }>;
}

type PickerWindow = Window & {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
    id?: string;
    startIn?: string;
  }) => Promise<DirectoryHandle>;
};

/** Chromium only: Safari and Firefox have no directory picker. */
export function canSaveToFolder(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as PickerWindow).showDirectoryPicker === 'function'
  );
}

async function freeName(dir: DirectoryHandle, name: string): Promise<string> {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let i = 1; ; i++) {
    const candidate = i === 1 ? name : `${stem}-${i}${ext}`;
    try {
      await dir.getFileHandle(candidate);
    } catch {
      return candidate; // NotFoundError: free
    }
  }
}

/**
 * Writes files into a folder the visitor picks, never overwriting a file already there. The picker
 * opens in the usual place for this kind of file, or where they last saved that kind.
 * Resolves to the number saved, or null if the visitor closed the picker.
 */
export async function saveToFolder(
  files: readonly NamedBlob[],
  place: { id: string; startIn: 'pictures' | 'documents' } = {
    id: 'image-results',
    startIn: 'pictures',
  },
): Promise<number | null> {
  const picker = (window as PickerWindow).showDirectoryPicker;
  if (!picker) return null;
  let dir: DirectoryHandle;
  try {
    dir = await picker({ mode: 'readwrite', ...place });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    throw error;
  }
  let saved = 0;
  for (const file of files) {
    const handle = await dir.getFileHandle(await freeName(dir, file.name), { create: true });
    const writable = await handle.createWritable();
    await writable.write(file.blob);
    await writable.close();
    saved++;
  }
  return saved;
}

export function toFiles(files: readonly NamedBlob[]): File[] {
  return files.map((f) => new File([f.blob], f.name, { type: f.blob.type }));
}

/** True when the share sheet can take these files (mostly phones: to the gallery, WhatsApp…). */
export function canShareFiles(files: readonly File[]): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    files.length > 0 &&
    navigator.canShare({ files: [...files] })
  );
}

/** Opens the share sheet. Resolves false when the visitor cancels it. */
export async function shareFiles(files: readonly File[]): Promise<boolean> {
  try {
    await navigator.share({ files: [...files] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false;
    throw error;
  }
}
