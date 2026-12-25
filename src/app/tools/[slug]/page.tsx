import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AdSlot from '@/components/ads/AdSlot';
import { MoreCalculators } from '@/components/calculator/MoreCalculators';
import Breadcrumbs, { breadcrumbSchema } from '@/components/layout/Breadcrumbs';
import { RecordVisit } from '@/components/personal/RecordVisit';
import JsonLd from '@/components/seo/JsonLd';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { ToolPageHeader } from '@/components/tools/ToolPageHeader';
import ToolRenderer from '@/components/ToolRenderer';
import { AccordionItem } from '@/components/ui/Accordion';
import { Alert } from '@/components/ui/Alert';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SITE } from '@/config/site';
import { isInSuite } from '@/data/calculators';
import { getCategory } from '@/data/categories';
import { getTool, relatedTools, tools } from '@/data/tools';
import { adBelowTool } from '@/lib/ads';
import { pageMetadata } from '@/lib/seo';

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
 * Every tool page has the same shape: the header (h1, summary, badges, save and share), the tool,
 * then "About this tool" (the intro), how-to steps and FAQs (with HowTo and FAQPage schema),
 * related tools and the reserved ad slots. Opening the page adds the tool to "recent".
 */
export default async function ToolPage({ params }: Props) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();

  const category = getCategory(tool.category)!;
  const related = relatedTools(tool);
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
            applicationCategory: category.applicationCategory,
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
      <ToolPageHeader tool={tool} />

      <section aria-label="Tool" className="mt-8">
        <ToolRenderer slug={tool.slug} />
      </section>

      {tool.disclaimer && (
        <Alert tone="warning" className="mt-6">
          {tool.disclaimer}
        </Alert>
      )}

      {isInSuite(tool.slug) && <MoreCalculators current={tool.slug} />}

      {adBelowTool(tool.category) && <AdSlot slot="tool-below-fold" />}

      {/* Its own margin: with ads off the slot renders nothing (with ads on, the margins collapse). */}
      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-3">
        <article className="min-w-0 space-y-12 lg:col-span-2">
          <div>
            <SectionHeader title="About this tool" />
            <p className="max-w-prose text-lg leading-8 text-pretty text-fg-muted">{tool.intro}</p>
          </div>

          <div>
            <SectionHeader title="How to use this tool" />
            <ol className="space-y-4">
              {tool.howTo.map((step, i) => (
                <li key={step} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-on-accent-soft tabular-nums">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 leading-7 text-fg">{step}</p>
                </li>
              ))}
            </ol>
          </div>

          <AdSlot slot="tool-in-content" minHeight={250} />

          <div>
            <SectionHeader title="Frequently asked questions" />
            <div className="space-y-3">
              {tool.faqs.map((f) => (
                <AccordionItem key={f.q} question={f.q}>
                  <p>{f.a}</p>
                </AccordionItem>
              ))}
            </div>
          </div>
        </article>

        <aside className="min-w-0 space-y-8">
          <RelatedTools
            tools={related}
            title={related.some((t) => t.category === tool.category) ? undefined : 'Popular tools'}
          />
          {/* Only the ad sticks: the whole column would be taller than the screen. */}
          <AdSlot
            slot="tool-sidebar"
            minHeight={600}
            className="hidden lg:sticky lg:top-24 lg:block"
          />
        </aside>
      </div>

      <RecordVisit slug={tool.slug} />
    </Container>
  );
}
