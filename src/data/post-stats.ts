import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readingMinutes } from '@/lib/reading-time';

/**
 * Minutes to read a blog post, counted from its MDX file. Server only: it reads
 * src/content/blog/<slug>.mdx at build time, so never import it from a client component.
 */
export function postReadingMinutes(slug: string): number {
  const file = path.join(process.cwd(), 'src', 'content', 'blog', `${slug}.mdx`);
  return readingMinutes(readFileSync(file, 'utf8'));
}
