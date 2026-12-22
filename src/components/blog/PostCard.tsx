import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Card, stretchedLinkClass } from '@/components/ui/Card';
import { cx } from '@/components/ui/cx';
import { formatDate, type Post } from '@/data/posts';

/** A guide in a grid: date (and reading time), title, summary. The title link covers the card. */
export function PostCard({ post, minutes }: { post: Post; minutes?: number }) {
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
      <span
        aria-hidden="true"
        className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-accent"
      >
        Read the guide
        <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </span>
    </Card>
  );
}
