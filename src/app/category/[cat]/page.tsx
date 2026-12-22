import type { Metadata } from 'next';
import { Hourglass } from 'lucide-react';
import { notFound } from 'next/navigation';
import { ToolIcon } from '@/components/icons/ToolIcon';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import { CategoryCard } from '@/components/tools/CategoryCard';
import { ToolDirectory } from '@/components/tools/ToolDirectory';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/States';
import { categories, getCategory } from '@/data/categories';
import { liveCategories, popularTools, toolIndex, toolsInCategory } from '@/data/tools';
import { toolCountLabel } from '@/lib/directory/logic';
import { pageMetadata } from '@/lib/seo';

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

/** A category's most popular tools, for its card. */
const topTools = (slug: string, limit = 3) =>
  toolIndex(popularTools(Infinity).filter((t) => t.category === slug)).slice(0, limit);

export default async function CategoryPage({ params }: Props) {
  const category = getCategory((await params).cat);
  if (!category) notFound();
  const items = toolIndex(toolsInCategory(category.slug));
  const live = liveCategories();
  const others = live.filter((c) => c.slug !== category.slug);

  return (
    <Container className="py-10 sm:py-14">
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: category.name, href: `/category/${category.slug}/` },
        ]}
      />
      <PageHeader
        icon={<ToolIcon name={category.icon} size="lg" />}
        title={category.name}
        description={category.description}
        meta={items.length > 0 ? toolCountLabel(items.length) : 'Coming soon'}
      />
      <div className="mt-8">
        {items.length > 0 ? (
          <ToolDirectory items={items} categories={live} lockedCategory={category.slug} />
        ) : (
          <EmptyState
            icon={<Hourglass />}
            title="New tools are coming here soon"
            description="We are building this category now. Meanwhile, every tool that is ready is one click away."
            actions={
              <>
                <ButtonLink href="/tools/">Browse all tools</ButtonLink>
                <ButtonLink href="/contact/" variant="outline">
                  Request a tool
                </ButtonLink>
              </>
            }
          />
        )}
      </div>
      {others.length > 0 && (
        <section aria-labelledby="explore-heading" className="mt-16">
          <SectionHeader id="explore-heading" title="Explore other categories" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((c) => (
              <CategoryCard key={c.slug} category={c} tools={topTools(c.slug)} />
            ))}
          </div>
        </section>
      )}
    </Container>
  );
}
