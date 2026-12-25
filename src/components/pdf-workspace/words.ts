import { formatBytes } from '@/lib/files/bytes';
import { LIMITS } from '@/lib/image/limits';
import type { Loaded, Made } from './workspace';

/** "1 PDF", "1,234 PDFs". */
export const count = (value: number, [one, many]: readonly [one: string, many: string]) =>
  `${value.toLocaleString('en-US')} ${value === 1 ? one : many}`;

export const PAGES = ['page', 'pages'] as const;

/** A word of warning for a lot of files at once, or null. */
export const sizeNote = (bytes: number) =>
  bytes > LIMITS.warnTotalBytes
    ? `That’s ${formatBytes(bytes)} in all. A phone or an older computer may run out of memory.`
    : null;

/** "24 pages · 4.2 MB". */
export const madeSummary = (files: readonly Pick<Made, 'sizes' | 'blob'>[]) =>
  `${count(
    files.reduce((sum, { sizes }) => sum + sizes.length, 0),
    PAGES,
  )} · ${formatBytes(files.reduce((sum, { blob }) => sum + blob.size, 0))}`;

interface Waiting {
  file: File;
  load: Loaded<unknown> | { status: 'reading' };
}

/** Why the main button can't start yet because of the files themselves, or null if they are fine. */
export function filesReason(
  items: readonly Waiting[],
  noun: readonly [one: string, many: string],
): { problem: string | null; missing: string | null } {
  const those = (status: Waiting['load']['status']) =>
    items.filter((item) => item.load.status === status);
  const failed = those('error');
  const locked = those('locked');
  const reading = those('reading');
  let problem: string | null = null;
  if (failed.length === 1) problem = `“${failed[0]!.file.name}” can’t be used. Remove it to go on.`;
  else if (failed.length > 1)
    problem = `${count(failed.length, noun)} can’t be used. Remove them to go on.`;
  let missing: string | null = null;
  if (locked.length === 1)
    missing = `“${locked[0]!.file.name}” is locked. Type its password, or remove it.`;
  else if (locked.length > 1)
    missing = `${count(locked.length, noun)} are locked. Type their passwords, or remove them.`;
  else if (reading.length > 0) missing = `Reading ${count(reading.length, noun)}…`;
  return { problem, missing };
}

/** What the polite live region says. It changes only at milestones, not with every percent. */
export function liveMessage(
  state: {
    items: readonly Waiting[];
    run: { status: 'idle' | 'working' | 'failed' | 'done'; progress?: number };
    undo: { items: readonly unknown[] } | null;
  },
  noun: readonly [one: string, many: string],
  busy: string,
  done: string,
): string {
  const { items, run, undo } = state;
  if (items.length === 0)
    return undo ? `${count(undo.items.length, noun)} removed. Undo is available.` : '';
  if (run.status === 'working') return (run.progress ?? 0) >= 0.5 ? 'More than halfway.' : busy;
  if (run.status === 'done') return done;
  const having = (status: Waiting['load']['status']) =>
    items.filter((item) => item.load.status === status).length;
  if (having('reading') > 0) return `Adding ${count(items.length, noun)}…`;
  return [
    having('ready') > 0 && `${count(having('ready'), noun)} ready.`,
    having('locked') > 0 && `${count(having('locked'), noun)} locked.`,
    having('error') > 0 && `${count(having('error'), noun)} can’t be used.`,
  ]
    .filter(Boolean)
    .join(' ');
}
