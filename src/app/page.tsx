import Link from 'next/link';
import JsonLd from '@/components/seo/JsonLd';
import ToolCard from '@/components/ToolCard';
import { SITE } from '@/config/site';
import { categories } from '@/data/categories';
import { tools, toolsInCategory } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: `${SITE.name}: Free Online Calculators, Image & PDF Tools`,
  description: SITE.description,
  path: '/',
});

export default function HomePage() {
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
      <section className="py-10 text-center sm:py-16">
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Free online tools that <span className="text-brand-600">just work</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
          Tax and salary calculators, image tools and PDF tools. No sign-up, no uploads: everything
          runs privately in your browser.
        </p>
        <Link
          href="/tools/"
          className="bg-brand-600 hover:bg-brand-700 mt-6 inline-block rounded-xl px-6 py-3 font-semibold text-white shadow hover:text-white"
        >
          Browse all {tools.length} tools
        </Link>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold text-slate-900">Popular tools</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.slice(0, 6).map((t) => (
            <ToolCard key={t.slug} tool={t} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold text-slate-900">Categories</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {categories.map((c) => {
            const count = toolsInCategory(c.slug).length;
            return (
              <Link
                key={c.slug}
                href={`/category/${c.slug}/`}
                className="hover:border-brand-500 rounded-2xl border border-slate-200 bg-white p-5 no-underline shadow-sm"
              >
                <span className="text-3xl" aria-hidden="true">
                  {c.icon}
                </span>
                <p className="mt-2 font-semibold text-slate-900">{c.name}</p>
                <p className="text-sm text-slate-600">{c.description}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {count > 0 ? `${count} tools` : 'Coming soon'}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
