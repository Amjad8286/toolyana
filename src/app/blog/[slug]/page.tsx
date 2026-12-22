import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdSlot from '@/components/ads/AdSlot';
import { ToolIcon } from '@/components/icons/ToolIcon';
import Breadcrumbs, { breadcrumbSchema } from '@/components/layout/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import { SITE } from '@/config/site';
import { formatDate, getPost, posts } from '@/data/posts';
import { getTool } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/ui/Container';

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
        <article className="prose-tool rounded-2xl bg-white p-6 shadow-sm sm:p-10">
          <h1 className="text-3xl font-extrabold text-slate-900">{post.title}</h1>
          <p className="text-sm text-slate-500">{formatDate(post.pubDate)}</p>
          {tool && (
            <Link
              href={`/tools/${tool.slug}/`}
              className="my-6 flex items-center gap-3 rounded-xl bg-brand-50 p-4 font-semibold no-underline"
            >
              <ToolIcon name={tool.icon} size="sm" />
              Try the free {tool.h1} →
            </Link>
          )}
          <Content />
        </article>
        <AdSlot slot="blog-after-article" />
      </div>
    </Container>
  );
}
