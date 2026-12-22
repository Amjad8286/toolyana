import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolIcon } from '@/components/icons/ToolIcon';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import ToolCard from '@/components/ToolCard';
import { categories, getCategory } from '@/data/categories';
import { toolsInCategory } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/ui/Container';

type Props = { params: Promise<{ cat: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map((c) => ({ cat: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = getCategory((await params).cat);
  if (!category) return {};
  return pageMetadata({
    title: `Free ${category.name}`,
    description: category.description,
    path: `/category/${category.slug}/`,
    noindex: toolsInCategory(category.slug).length === 0,
  });
}

export default async function CategoryPage({ params }: Props) {
  const category = getCategory((await params).cat);
  if (!category) notFound();
  const list = toolsInCategory(category.slug);

  return (
    <Container className="py-10">
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: category.name, href: `/category/${category.slug}/` },
        ]}
      />
      <h1 className="flex items-center gap-3 text-3xl font-extrabold text-slate-900">
        <ToolIcon name={category.icon} />
        {category.name}
      </h1>
      <p className="mt-2 mb-8 max-w-2xl text-slate-600">{category.description}</p>
      {list.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => (
            <ToolCard key={t.slug} tool={t} />
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-white p-6 text-slate-600 shadow-sm">
          New tools are coming here soon. <Link href="/tools/">Browse all tools</Link>.
        </p>
      )}
    </Container>
  );
}
