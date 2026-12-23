/** Minutes needed to read `text`: whitespace-separated words, rounded up, at least one minute. */
export function readingMinutes(text: string, wordsPerMinute = 200): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}
