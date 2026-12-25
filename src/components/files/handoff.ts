import type { Incoming } from './collect';

/**
 * Files that one tool leaves for another, which takes them when its page opens. They wait in
 * memory only, for as long as the visitor stays on the site.
 */
const waiting = new Map<string, readonly Incoming[]>();

/** `tool` is the slug of the one that takes them. */
export function leaveFiles(tool: string, files: readonly Incoming[]) {
  waiting.set(tool, files);
}

/** Takes what was left for a tool. The second time there is nothing. */
export function takeFiles(tool: string): readonly Incoming[] | null {
  const files = waiting.get(tool) ?? null;
  waiting.delete(tool);
  return files;
}
