import { PostCard } from '@/components/blog/PostCard';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { postReadingMinutes } from '@/data/post-stats';
import { sortedPosts } from '@/data/posts';
import { getTool } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';

const description =
  "Plain-English guides that explain the rules behind Toolyana's calculators and tools.";

export const metadata = pageMetadata({
  title: 'Blog: Guides for Taxes, Salaries and Everyday Tools',
  description,
  path: '/blog/',
});

export default function BlogIndex() {
  return (
    <Container className="py-10 sm:py-14">
      <PageHeader eyebrow="Guides" title="Blog" description={description} />
      <h2 className="sr-only">All guides</h2>
      <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sortedPosts().map((p) => (
          <li key={p.slug}>
            <PostCard
              post={p}
              minutes={postReadingMinutes(p.slug)}
              tool={p.tool ? getTool(p.tool) : undefined}
            />
          </li>
        ))}
      </ul>
    </Container>
  );
}
