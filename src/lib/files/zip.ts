export interface ZipEntry {
  name: string;
  blob: Blob;
  lastModified?: Date;
}

/** Fetches the ZIP code ahead of the click, for tools that need nothing else from the network. */
export const loadZip = () => import('client-zip');

/**
 * One ZIP of the given files. Images and PDFs are already compressed, so they are stored as they are:
 * compressing again would cost time and save nothing. client-zip loads only when called.
 */
export async function zipFiles(entries: readonly ZipEntry[]): Promise<Blob> {
  const { downloadZip } = await loadZip();
  const now = new Date();
  const response = downloadZip(
    entries.map((e) => ({ name: e.name, input: e.blob, lastModified: e.lastModified ?? now })),
    { compress: false },
  );
  const blob = await response.blob();
  return blob.type === 'application/zip' ? blob : new Blob([blob], { type: 'application/zip' });
}
