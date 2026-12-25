import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { PostCard } from '@/components/blog/PostCard';
import { FavouritesSection } from '@/components/home/FavouritesSection';
import { Hero } from '@/components/home/Hero';
import { TrustStrip } from '@/components/home/TrustStrip';
import JsonLd from '@/components/seo/JsonLd';
import { CategoryCard } from '@/components/tools/CategoryCard';
import { ToolCard } from '@/components/tools/ToolCard';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SITE } from '@/config/site';
import { postReadingMinutes } from '@/data/post-stats';
import { sortedPosts } from '@/data/posts';
import { getTool, liveCategories, popularTools, toIndexItem, toolIndex } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: `${SITE.name}: Free Online Calculators, Image, PDF & QR Tools`,
  description: SITE.description,
  path: '/',
});

function ViewAll({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

export default function HomePage() {
  const ranked = popularTools(Infinity);
  const popular = ranked.slice(0, 6);
  const posts = sortedPosts().slice(0, 3);

  return (
    <>
      <JsonLd
        data={[
          { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: SITE.url },
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: SITE.name,
            url: SITE.url,
            logo: `${SITE.url}/favicon.svg`,
          },
        ]}
      />
      <Hero popular={ranked.slice(0, 4).map((t) => ({ slug: t.slug, name: t.h1 }))} />

      <Container className="py-12 sm:py-16">
        <TrustStrip />

        <section aria-labelledby="popular-heading" className="mt-16 sm:mt-20">
          <SectionHeader
            id="popular-heading"
            title="Popular tools"
            action={<ViewAll href="/tools/">View all tools</ViewAll>}
          />
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {popular.map((t) => (
              <li key={t.slug}>
                <ToolCard tool={toIndexItem(t)} showFavourite />
              </li>
            ))}
          </ul>
        </section>

        <FavouritesSection />

        <section
          id="categories"
          aria-labelledby="categories-heading"
          className="mt-16 scroll-mt-24 sm:mt-20"
        >
          {/* Focusable: un-starring the last favourite removes the section above, and focus lands here. */}
          <SectionHeader id="categories-heading" title="Browse by category" focusable />
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liveCategories().map((c) => (
              <li key={c.slug}>
                <CategoryCard
                  category={c}
                  tools={toolIndex(ranked.filter((t) => t.category === c.slug)).slice(0, 3)}
                />
              </li>
            ))}
          </ul>
        </section>

        {posts.length > 0 && (
          <section aria-labelledby="guides-heading" className="mt-16 sm:mt-20">
            <SectionHeader
              id="guides-heading"
              title="Latest guides"
              action={<ViewAll href="/blog/">All guides</ViewAll>}
            />
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((p) => (
                <li key={p.slug}>
                  <PostCard
                    post={p}
                    minutes={postReadingMinutes(p.slug)}
                    tool={p.tool ? getTool(p.tool) : undefined}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}
