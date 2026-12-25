import { Link2, Lock, Scale } from 'lucide-react';
import AdSlot from '@/components/ads/AdSlot';
import { CalculatorHub } from '@/components/calculator/CalculatorHub';
import { hubPendingScript } from '@/components/calculator/hub-script';
import Breadcrumbs, { breadcrumbSchema } from '@/components/layout/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SITE } from '@/config/site';
import { CALCULATOR_GROUPS, HUB_META, suiteItems } from '@/data/calculators';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({ ...HUB_META, path: '/calculators/' });

const NOTES = [
  {
    icon: Lock,
    title: 'Your figures stay with you',
    text: 'Every sum is worked out in your browser. Nothing you type is sent anywhere, saved on a server or put in the page address.',
  },
  {
    icon: Scale,
    title: 'Checked against official sources',
    text: 'Rates, slabs and limits come from official notifications and tax tables, prices from the providers’ own pages, and the roofing rule from the building code, each with the date it was last checked and a link.',
  },
  {
    icon: Link2,
    title: 'Share or print a result',
    text: 'Copy link makes a link with your inputs in it, only when you press it. Print gives a clean page with the working.',
  },
];

/**
 * The calculator hub: every calculator of the suite in one workspace, switched in place. Each
 * still has its own page at /tools/<slug>/, the main landing page for searches.
 */
export default function CalculatorsPage() {
  const items = suiteItems();
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Calculators', href: '/calculators/' },
  ];
  return (
    <Container className="py-10">
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Calculators',
            url: `${SITE.url}/calculators/`,
            description: HUB_META.description,
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: items.map((c, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: c.name,
                url: `${SITE.url}/tools/${c.slug}/`,
              })),
            },
          },
          breadcrumbSchema(crumbs),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <PageHeader
        title="Calculators"
        description="Tax, pay, savings, roofing and AI cost calculators that look and work the same way. Pick one, change the example to your own figures, and switch freely: each keeps what you typed."
      />

      <div className="mt-8">
        {/* Before the hub's HTML: hides it while it shows another calculator than the link asks for. */}
        <script dangerouslySetInnerHTML={{ __html: hubPendingScript(items.map((i) => i.slug)) }} />
        <CalculatorHub items={items} groups={CALCULATOR_GROUPS} />
      </div>

      <section aria-labelledby="hub-about" className="mt-16">
        <SectionHeader id="hub-about" title="About these calculators" />
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {NOTES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-card border border-line bg-surface p-5 shadow-card">
              <Icon aria-hidden="true" className="size-6 text-accent" />
              <h3 className="mt-3 text-base font-semibold text-fg">{title}</h3>
              <p className="mt-1.5 leading-7 text-fg-muted">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-prose text-sm leading-6 text-fg-subtle">
          These calculators are guides, not tax, legal, financial or building advice. Toolyana is
          not connected with any government, tax authority, code body or AI provider.
        </p>
      </section>

      {/* Well below the workspace and its buttons. */}
      <AdSlot slot="calculators-below-copy" minHeight={250} />
    </Container>
  );
}
