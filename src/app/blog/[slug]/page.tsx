import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AdSlot from '@/components/ads/AdSlot';
import Breadcrumbs, { breadcrumbSchema } from '@/components/layout/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import { ToolCard } from '@/components/tools/ToolCard';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { SITE } from '@/config/site';
import { postReadingMinutes } from '@/data/post-stats';
import { formatDate, getPost, posts } from '@/data/posts';
import { getTool, toIndexItem } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return pageMetadata({
    title: post.title,
    description: post.description,
    path: `/blog/${post.slug}/`,
    type: 'article',
  });
}

export default async function BlogPost({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();

  const { default: Content } = await import(`@/content/blog/${post.slug}.mdx`);
  const tool = post.tool ? getTool(post.tool) : undefined;
  const path = `/blog/${post.slug}/`;
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Blog', href: '/blog/' },
    { name: post.title, href: path },
  ];

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-3xl">
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: post.title,
              description: post.description,
              datePublished: post.pubDate,
              dateModified: post.updatedDate ?? post.pubDate,
              author: { '@type': 'Organization', name: SITE.name },
              publisher: { '@type': 'Organization', name: SITE.name },
              mainEntityOfPage: SITE.url + path,
            },
            breadcrumbSchema(crumbs),
          ]}
        />
        <Breadcrumbs items={crumbs} />
        <article>
          <PageHeader
            title={post.title}
            meta={
              <p>
                <time dateTime={post.pubDate}>{formatDate(post.pubDate)}</time> ·{' '}
                {postReadingMinutes(post.slug)} min read
              </p>
            }
          />
          {tool && (
            <aside
              aria-labelledby="post-tool-heading"
              className="mt-8 rounded-card border border-line bg-surface-2 p-4 sm:p-5"
            >
              <h2 id="post-tool-heading" className="mb-3 text-sm font-semibold text-fg">
                Try the free tool
              </h2>
              <ToolCard tool={toIndexItem(tool)} variant="compact" />
            </aside>
          )}
          <div className="prose-tool mt-8 rounded-card border border-line bg-surface p-6 shadow-card sm:p-10">
            <Content />
          </div>
        </article>
        <AdSlot slot="blog-after-article" />
      </div>
    </Container>
  );
}
