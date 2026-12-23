import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ICONS } from '@/components/icons/registry';
import { Card, stretchedLinkClass } from '@/components/ui/Card';
import { cx } from '@/components/ui/cx';
import { formatDate, type Post } from '@/data/posts';
import type { Tool } from '@/data/types';

/**
 * A guide in a grid: date (and reading time), title, summary and, when the guide has one, a chip
 * linking to its tool. The title link covers the card; the chip sits above it.
 */
export function PostCard({
  post,
  minutes,
  tool,
}: {
  post: Post;
  minutes?: number;
  tool?: Pick<Tool, 'slug' | 'h1' | 'icon'>;
}) {
  const ToolGlyph = tool ? ICONS[tool.icon] : undefined;
  return (
    <Card as="article" interactive className="group flex h-full flex-col p-5">
      <p className="text-sm text-fg-subtle">
        <time dateTime={post.pubDate}>{formatDate(post.pubDate)}</time>
        {minutes !== undefined && <> · {minutes} min read</>}
      </p>
      <h3 className="mt-2 leading-snug font-semibold text-pretty text-fg">
        <Link
          href={`/blog/${post.slug}/`}
          data-stretched=""
          className={cx(
            stretchedLinkClass,
            'transition-colors duration-150 group-hover:text-accent',
          )}
        >
          {post.title}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-fg-muted">{post.description}</p>
      <div className="mt-auto flex flex-col items-start gap-3 pt-4">
        {tool && ToolGlyph && (
          <Link
            href={`/tools/${tool.slug}/`}
            className="relative z-10 inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-accent-soft px-3 text-xs font-semibold text-on-accent-soft underline-offset-2 hover:underline pointer-coarse:h-11"
          >
            <ToolGlyph aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="sr-only">Related tool: </span>
            <span className="truncate">{tool.h1}</span>
          </Link>
        )}
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1 text-sm font-semibold text-accent"
        >
          Read the guide
          <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </div>
    </Card>
  );
}
