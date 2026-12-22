import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AdSlot from '@/components/ads/AdSlot';
import Breadcrumbs, { breadcrumbSchema } from '@/components/layout/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import { ToolCard } from '@/components/tools/ToolCard';
import ToolRenderer from '@/components/ToolRenderer';
import { SITE } from '@/config/site';
import { getCategory } from '@/data/categories';
import { formatDate } from '@/data/posts';
import { getTool, relatedTools, toIndexItem, tools } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/ui/Container';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return tools.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = getTool((await params).slug);
  if (!tool) return {};
  return pageMetadata({
    title: tool.title,
    description: tool.description,
    path: `/tools/${tool.slug}/`,
  });
}

/**
 * Every tool page has the same SEO-friendly shape: H1 + intro, the tool, how-to steps,
 * FAQs (with FAQPage schema), related tools and reserved ad slots.
 */
export default async function ToolPage({ params }: Props) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();

  const category = getCategory(tool.category)!;
  const path = `/tools/${tool.slug}/`;
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: category.name, href: `/category/${category.slug}/` },
    { name: tool.h1, href: path },
  ];

  return (
    <Container className="py-10">
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: tool.h1,
            url: SITE.url + path,
            description: tool.description,
            applicationCategory:
              tool.category === 'finance' ? 'FinanceApplication' : 'MultimediaApplication',
            operatingSystem: 'Any (runs in the browser)',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            dateModified: tool.updated,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'HowTo',
            name: `How to use the ${tool.h1}`,
            step: tool.howTo.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: tool.faqs.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          },
          breadcrumbSchema(crumbs),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <header className="mb-6 max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          {tool.h1}
        </h1>
        <p className="mt-3 text-lg text-slate-600">{tool.intro}</p>
        <p className="mt-2 text-xs text-slate-500">Last reviewed {formatDate(tool.updated)}</p>
      </header>

      <section aria-label="Tool">
        <ToolRenderer slug={tool.slug} />
      </section>

      {tool.disclaimer && (
        <p className="mt-4 max-w-3xl text-xs text-slate-500">{tool.disclaimer}</p>
      )}

      <AdSlot slot="tool-below-fold" />

      <div className="grid gap-10 lg:grid-cols-3">
        <article className="prose-tool lg:col-span-2">
          <h2>How to use this tool</h2>
          <ol>
            {tool.howTo.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>

          <AdSlot slot="tool-in-content" minHeight={250} />

          <h2>Frequently asked questions</h2>
          {tool.faqs.map((f) => (
            <details
              key={f.q}
              className="mb-3 rounded-xl border border-slate-200 bg-white p-4 open:shadow-sm"
            >
              <summary className="cursor-pointer font-semibold text-slate-900">{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </article>

        <aside className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Related tools</h2>
          <div className="grid gap-4">
            {relatedTools(tool).map((t) => (
              <ToolCard key={t.slug} tool={toIndexItem(t)} />
            ))}
          </div>
          <AdSlot slot="tool-sidebar" minHeight={600} className="hidden lg:block" />
        </aside>
      </div>
    </Container>
  );
}
