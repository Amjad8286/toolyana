import { Badge } from '@/components/ui/Badge';
import { ExternalLink } from '@/components/ui/ExternalLink';
import { formatDate } from '@/lib/calculator/format';
import { toMinor } from '@/lib/calculator/money';
import type { Regime } from '@/lib/india-tax/logic';
import type { BudgetProposal } from '@/lib/india-tax/rates';
import { rupees } from '@/lib/india-tax/text';
import { CompareTable } from './CompareTable';

/** Tax a year in each regime, rupees: by the law in force, and as the Budget proposes. */
export interface BudgetTaxes {
  now: Record<Regime, number>;
  proposed: Record<Regime, number>;
}

/**
 * The same income under a Budget's proposals, between the speech and the Finance Act. It never
 * passes for the law: the label says what it is before any figure. With no proposal set (see
 * src/lib/india-tax/rates.ts), it shows nothing.
 */
export function BudgetComparison({
  year,
  proposal,
  taxes,
}: {
  /** The tax year of the law in force: "2026-27". */
  year: string;
  proposal: BudgetProposal | null;
  taxes: BudgetTaxes | null;
}) {
  if (!proposal || !taxes) return null;
  const { now, proposed } = taxes;
  const regimes = ['new', 'old'] as const;
  const change = (regime: Regime) => {
    const difference = proposed[regime] - now[regime];
    if (difference === 0) return 'No change';
    return `${rupees(toMinor(Math.abs(difference)))} ${difference < 0 ? 'less' : 'more'}`;
  };
  return (
    <div className="space-y-3 rounded-control border border-line p-4">
      <Badge tone="warning">Proposed in the Budget, not law yet</Badge>
      <CompareTable
        caption="Your income tax under the proposals"
        columns={['New regime', 'Old regime']}
        rows={[
          { label: `${year}, now`, values: regimes.map((r) => rupees(toMinor(now[r]))) },
          {
            label: `${proposal.rules.label}, proposed`,
            values: regimes.map((r) => rupees(toMinor(proposed[r]))),
          },
          { label: 'Change', values: regimes.map(change), strong: true },
        ]}
      />
      <p className="text-sm leading-6 text-fg-muted">
        On the same income, with the rates announced on {formatDate(proposal.announced)} for tax
        year {proposal.rules.label}. They become law only when Parliament passes the Finance Act,
        and can change before that. Source:{' '}
        <ExternalLink href={proposal.source.href}>{proposal.source.label}</ExternalLink>.
      </p>
    </div>
  );
}
