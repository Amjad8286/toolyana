import type { ReactNode } from 'react';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { MoneyField, Segmented, SelectField } from '@/components/ui/fields';
import type { BaseDeduction, TaxChange } from '@/lib/us-tax/logic';
import { TAX_YEAR_LIST, yearRules, type FilingStatus, type TaxYear } from '@/lib/us-tax/rates';
import { bracketWorking, STATUS_NAME, STATUS_OPTIONS, usd } from '@/lib/us-tax/text';
import { CompareTable } from './CompareTable';

/**
 * What the US tax calculators share on screen: the questions every one of them asks (tax year,
 * filing status, MAGI, itemized deductions), the tax without and with the deduction, and the steps
 * that work it out. The maths is in src/lib/us-tax/.
 */

/** A question about the person's income: kept as typed, in dollars. */
type Amount = number | '';

export function TaxYearField({
  id,
  value,
  onChange,
  info,
  children,
}: {
  id: string;
  value: TaxYear;
  onChange: (year: TaxYear) => void;
  info: ReactNode;
  /** A note under the years, such as one about the chosen year's forms. */
  children?: ReactNode;
}) {
  return (
    <div>
      <FieldLabel id={id} as="span" labelId={`${id}-label`} label="Tax year" info={info} />
      <Segmented
        label="Tax year"
        labelledBy={`${id}-label`}
        value={value}
        onChange={onChange}
        options={TAX_YEAR_LIST.map((year) => ({ value: year, label: year }))}
      />
      {yearRules(value).estimate && (
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
          {value} brackets aren’t published yet, so this uses {Number(value) - 1}’s as an estimate.
        </p>
      )}
      {children}
    </div>
  );
}

export function FilingStatusField({
  id,
  value,
  onChange,
  hint,
}: {
  id: string;
  value: FilingStatus;
  onChange: (status: FilingStatus) => void;
  hint?: ReactNode;
}) {
  return (
    <SelectField
      id={id}
      label="Filing status"
      value={value}
      onChange={onChange}
      options={STATUS_OPTIONS}
      hint={hint}
    />
  );
}

export function MagiField({
  id,
  value,
  onChange,
  error,
  more,
  hint = 'For most people, the same as adjusted gross income.',
}: {
  id: string;
  value: Amount;
  onChange: (magi: Amount) => void;
  error?: string;
  /** What else to say in the explanation, such as what is part of it. */
  more?: string;
  hint?: ReactNode;
}) {
  return (
    <MoneyField
      id={id}
      label="Modified adjusted gross income (MAGI)"
      info={`Your adjusted gross income (Form 1040, line 11b), plus any foreign or Puerto Rico income you excluded.${more ? ` ${more}` : ''}`}
      currency="USD"
      decimals={0}
      value={value}
      onChange={onChange}
      error={error}
      hint={hint}
    />
  );
}

/** Itemized and other deductions, for "More options": they set the taxable income. */
export function DeductionFields({
  idPrefix,
  itemized,
  otherDeductions,
  onChange,
  errors,
  standardDeduction,
}: {
  idPrefix: string;
  itemized: Amount;
  otherDeductions: Amount;
  onChange: (patch: { itemized?: Amount; otherDeductions?: Amount }) => void;
  errors: { itemized?: string; otherDeductions?: string };
  /** The standard deduction it is compared with, in cents. */
  standardDeduction: number;
}) {
  return (
    <>
      <MoneyField
        id={`${idPrefix}-itemized`}
        label="Itemized deductions"
        info="Mortgage interest, state and local taxes, gifts to charity and the like, from Schedule A."
        currency="USD"
        decimals={0}
        value={itemized}
        onChange={(value) => onChange({ itemized: value })}
        error={errors.itemized}
        hint={`Used only when more than your standard deduction, ${usd(standardDeduction)}.`}
      />
      <MoneyField
        id={`${idPrefix}-other`}
        label="Other deductions from taxable income"
        currency="USD"
        decimals={0}
        value={otherDeductions}
        onChange={(value) => onChange({ otherDeductions: value })}
        error={errors.otherDeductions}
        hint="Such as the qualified business income deduction."
      />
    </>
  );
}

/** Taxable income, top rate and tax, without and with the deduction. */
export function TaxComparison({
  year,
  change: { before, after, saved },
  withLabel,
}: {
  year: TaxYear;
  change: TaxChange;
  /** The second column: "With the deduction". */
  withLabel: string;
}) {
  return (
    <CompareTable
      caption={`Federal income tax, ${year}`}
      columns={['Without', withLabel]}
      best={saved > 0 ? 1 : undefined}
      bestLabel="Lower"
      rows={[
        { label: 'Taxable income', values: [usd(before.taxable), usd(after.taxable)] },
        { label: 'Top tax rate', values: [`${before.rate}%`, `${after.rate}%`] },
        { label: 'Federal income tax', values: [usd(before.tax), usd(after.tax)], strong: true },
      ]}
    />
  );
}

export interface Step {
  label: ReactNode;
  working: ReactNode;
  result: ReactNode;
}

/** From MAGI to the tax saved, for "How we worked this out". `it` is "it" or "them". */
export function taxSteps(
  { before, after, saved }: TaxChange,
  base: BaseDeduction,
  magi: number,
  deduction: number,
  it: 'it' | 'them',
): Step[] {
  const deductionName = base.itemizing
    ? 'itemized deductions'
    : base.extra65 > 0
      ? `standard deduction (${usd(base.baseStandard)} + ${usd(base.extra65)} for age 65)`
      : 'standard deduction';
  const other = base.otherDeductions;
  return [
    {
      label: `Taxable income without ${it}`,
      working: `${usd(magi)} − ${usd(base.deductionUsed)} ${deductionName}${
        other > 0 ? ` − ${usd(other)} other deductions` : ''
      }`,
      result: usd(before.taxable),
    },
    {
      label: `Tax without ${it}`,
      working: bracketWorking(before.lines),
      result: usd(before.tax),
    },
    {
      label: `Taxable income with ${it}`,
      working: `${usd(before.taxable)} − ${usd(deduction)}`,
      result: usd(after.taxable),
    },
    { label: `Tax with ${it}`, working: bracketWorking(after.lines), result: usd(after.tax) },
    { label: 'Tax saved', working: `${usd(before.tax)} − ${usd(after.tax)}`, result: usd(saved) },
  ];
}

/** The notes under those steps: the rounding, and what no US calculator here covers. */
export function TaxNotes({ year, status }: { year: TaxYear; status: FilingStatus }) {
  return (
    <>
      <p>
        We take your MAGI as your adjusted gross income, and work the tax from the {year} rate
        schedules for {STATUS_NAME[status]} filers, to the cent. Below $100,000 of taxable income,
        the IRS Tax Table works from the middle of each $50 band, so the tax on your return can
        differ by a few dollars.
      </p>
      <p>
        Not covered: tax credits such as the Child Tax Credit, the alternative minimum tax, lower
        rates on capital gains and dividends, and state income tax.
      </p>
    </>
  );
}
