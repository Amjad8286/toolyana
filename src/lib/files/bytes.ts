/** "512 B", "2 KB", "1.5 MB" (1 KB = 1,024 bytes, as file managers mostly count). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  const fmt = (v: number) =>
    new Intl.NumberFormat('en-US', { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
  if (kb < 1024) return `${fmt(kb)} KB`;
  return `${fmt(kb / 1024)} MB`;
}

/** How much smaller a new file is than the old one, in whole percent; negative when it grew. */
export function savedPercent(before: number, after: number): number {
  if (before <= 0) return 0;
  const saved = Math.round((1 - after / before) * 100);
  // Something is left, so a file is never all of it smaller.
  return after > 0 ? Math.min(saved, 99) : saved;
}

/** "24.3 MB → 3.1 MB, 87% smaller". */
export function sizeChange(before: number, after: number): string {
  const saved = savedPercent(before, after);
  const change = saved > 0 ? `${saved}% smaller` : saved < 0 ? `${-saved}% bigger` : 'same size';
  return `${formatBytes(before)} → ${formatBytes(after)}, ${change}`;
}

/** Whether two files hold the same bytes. It reads them in steps, so it stops at the first difference. */
export async function sameFile(a: Blob, b: Blob, step = 4 * 1024 * 1024): Promise<boolean> {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  const part = async (file: Blob, at: number) =>
    new Uint8Array(await file.slice(at, at + step).arrayBuffer());
  for (let at = 0; at < a.size; at += step) {
    const [x, y] = await Promise.all([part(a, at), part(b, at)]);
    if (x.some((byte, i) => byte !== y[i])) return false;
  }
  return true;
}

export function joinBytes(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
