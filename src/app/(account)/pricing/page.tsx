import { notFound } from 'next/navigation';
import { PlanCard } from '@/components/account/PlanCard';
import { AccordionItem } from '@/components/ui/Accordion';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ACCOUNTS_ENABLED } from '@/config/site';
import { PLAN_ORDER, PLANS } from '@/lib/account/plans';
import type { Plan } from '@/lib/account/types';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Pricing',
  description:
    'Every Toolyana tool is free. Compare the Free plan with Pro, planned for heavy use with no ads, bigger files and batches.',
  path: '/pricing/',
  noindex: true,
});

const plans = PLAN_ORDER.map((id) => PLANS[id]);

// Rows come from the plans' limits, so the table always matches plans.ts.
const COMPARE: { label: string; value: (p: Plan) => string }[] = [
  {
    label: 'Price',
    value: (p) =>
      p.priceMonthly === null
        ? 'To be announced'
        : p.priceMonthly === 0
          ? 'Free'
          : `$${p.priceMonthly} a month`,
  },
  { label: 'Files in one batch', value: (p) => String(p.limits.batchFiles) },
  { label: 'Largest file', value: (p) => `${p.limits.maxFileMb} MB` },
  {
    label: 'Exports a day',
    value: (p) => (p.limits.dailyExports === Infinity ? 'No limit' : String(p.limits.dailyExports)),
  },
  { label: 'Ads', value: (p) => (p.limits.ads ? 'Shown' : 'None') },
];

const FAQS = [
  {
    q: 'Do I need an account to use the tools?',
    a: 'No. Every tool works without an account, and the files and numbers you enter never leave your browser.',
  },
  {
    q: 'What will Pro cost?',
    a: 'Pro is still being built and its price has not been set. It will be announced before Pro launches.',
  },
  {
    q: 'Does Pro upload my files?',
    a: 'No. Pro tools run in your browser like the free ones. Pro raises the limits and removes the ads.',
  },
  {
    q: 'What happens to my favourites?',
    a: 'On the Free plan they are saved in this browser. Pro keeps them with your account, so they appear on all your devices.',
  },
];

export default function PricingPage() {
  if (!ACCOUNTS_ENABLED) notFound();
  return (
    <Container className="py-10 sm:py-14">
      <PageHeader
        eyebrow="Plans"
        title="Pricing"
        description="Every tool is free to use. Pro is planned for people who use Toolyana a lot."
      />

      <section aria-labelledby="plans-heading" className="mt-10 lg:max-w-4xl">
        <h2 id="plans-heading" className="sr-only">
          Plans
        </h2>
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {plans.map((p) => (
            <li key={p.id}>
              <PlanCard plan={p} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="compare-heading" className="mt-16 lg:max-w-4xl">
        <SectionHeader id="compare-heading" title="Compare plans" />
        <div className="overflow-x-auto rounded-card border border-line bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">The Free and Pro plans compared</caption>
            <thead className="border-b border-line bg-surface-2 text-fg-muted">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Feature
                </th>
                {plans.map((p) => (
                  <th key={p.id} scope="col" className="px-5 py-3 font-semibold text-fg">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COMPARE.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="px-5 py-3 font-medium text-fg">
                    {row.label}
                  </th>
                  {plans.map((p) => (
                    <td key={p.id} className="px-5 py-3 text-fg-muted tabular-nums">
                      {row.value(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="pricing-faq-heading" className="mt-16 lg:max-w-4xl">
        <SectionHeader id="pricing-faq-heading" title="Questions" />
        <div className="space-y-3">
          {FAQS.map((f) => (
            <AccordionItem key={f.q} question={f.q}>
              <p>{f.a}</p>
            </AccordionItem>
          ))}
        </div>
      </section>
    </Container>
  );
}
