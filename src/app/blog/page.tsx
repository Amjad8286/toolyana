import Link from 'next/link';
import { formatDate, sortedPosts } from '@/data/posts';
import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/ui/Container';

export const metadata = pageMetadata({
  title: 'Blog: Guides for Taxes, Salaries and Everyday Tools',
  description:
    "Plain-English guides that explain the rules behind Toolyana's calculators and tools.",
  path: '/blog/',
});

export default function BlogIndex() {
  return (
    <Container className="py-10">
      <h1 className="mb-8 text-3xl font-extrabold text-slate-900">Blog</h1>
      <div className="grid gap-4">
        {sortedPosts().map((p) => (
          <Link
            key={p.slug}
            href={`/blog/${p.slug}/`}
            className="rounded-2xl border border-slate-200 bg-white p-5 no-underline shadow-sm hover:border-brand-500"
          >
            <p className="text-xs text-slate-500">{formatDate(p.pubDate)}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{p.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{p.description}</p>
          </Link>
        ))}
      </div>
    </Container>
  );
}
