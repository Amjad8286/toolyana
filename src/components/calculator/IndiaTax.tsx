import type { ReactNode } from 'react';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, MoneyField, Segmented } from '@/components/ui/fields';
import { toMinor } from '@/lib/calculator/money';
import type { GainLine, IncomeTax } from '@/lib/india-tax/logic';
import type { AgeGroup } from '@/lib/india-tax/rates';
import { AGE_OPTIONS, exact, GAIN_NAME, rupees } from '@/lib/india-tax/text';
import type { Step } from './Shell';

/**
 * What the India tax calculators share on screen: the person's age, the old regime's deductions,
 * and the steps from the slabs to the tax for the year. The maths is in src/lib/india-tax/.
 */

/** An amount as typed, in rupees. */
type Amount = number | '';

export function AgeField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: AgeGroup;
  onChange: (age: AgeGroup) => void;
}) {
  return (
    <div>
      <FieldLabel
        id={id}
        as="span"
        labelId={`${id}-label`}
        label="Your age"
        info="In the old regime, tax starts at ₹3 lakh from age 60 and ₹5 lakh from 80, and health insurance limits rise. The new regime is the same at every age."
      />
      <Segmented
        label="Your age"
        labelledBy={`${id}-label`}
        value={value}
        onChange={onChange}
        options={AGE_OPTIONS}
      />
    </div>
  );
}

/** What someone paid a year towards the old regime's deductions. */
export interface OldRegimeAmounts {
  investments: Amount;
  healthSelf: Amount;
  healthParents: Amount;
  parentsSenior: boolean;
  ownNps: Amount;
  homeLoan: Amount;
}

/** 80C, 80D, own NPS and home-loan interest: the deductions both India tax pages ask about. */
export function OldRegimeDeductions({
  idPrefix,
  value,
  onChange,
  errors,
  investmentsHint,
  decimals,
}: {
  idPrefix: string;
  value: OldRegimeAmounts;
  onChange: (patch: Partial<OldRegimeAmounts>) => void;
  errors: Partial<Record<keyof OldRegimeAmounts, string>>;
  /** Whether the person's own PF is already counted. */
  investmentsHint: ReactNode;
  /** 0 on a page that takes whole rupees only. */
  decimals?: number;
}) {
  return (
    <>
      <MoneyField
        id={`${idPrefix}-investments`}
        label="80C investments, a year"
        info="Section 123 of the Income-tax Act, 2025 (earlier 80C): PPF, ELSS funds, life insurance, tuition fees, home-loan principal and the like, up to ₹1,50,000 with your PF."
        currency="INR"
        decimals={decimals}
        value={value.investments}
        onChange={(investments) => onChange({ investments })}
        error={errors.investments}
        hint={investmentsHint}
      />
      <MoneyField
        id={`${idPrefix}-health-self`}
        label="Health insurance for you and family, a year"
        info="Section 126 (earlier 80D): up to ₹25,000, or ₹50,000 from age 60."
        currency="INR"
        decimals={decimals}
        words={false}
        value={value.healthSelf}
        onChange={(healthSelf) => onChange({ healthSelf })}
        error={errors.healthSelf}
      />
      <div className="space-y-3">
        <MoneyField
          id={`${idPrefix}-health-parents`}
          label="Health insurance for parents, a year"
          info="Section 126 (earlier 80D): up to ₹25,000 more, or ₹50,000 when they are 60 or older."
          currency="INR"
          decimals={decimals}
          words={false}
          value={value.healthParents}
          onChange={(healthParents) => onChange({ healthParents })}
          error={errors.healthParents}
        />
        <Checkbox
          id={`${idPrefix}-parents-senior`}
          checked={value.parentsSenior}
          onChange={(parentsSenior) => onChange({ parentsSenior })}
          label="My parents are 60 or older"
        />
      </div>
      <MoneyField
        id={`${idPrefix}-own-nps`}
        label="Your own NPS, a year"
        info="Section 124(3) (earlier 80CCD(1B)): up to ₹50,000, on top of the ₹1,50,000 limit."
        currency="INR"
        decimals={decimals}
        words={false}
        value={value.ownNps}
        onChange={(ownNps) => onChange({ ownNps })}
        error={errors.ownNps}
      />
      <MoneyField
        id={`${idPrefix}-home-loan`}
        label="Home-loan interest, a year"
        info="Section 22(2) (earlier 24(b)): interest on a loan for the home you live in, up to ₹2,00,000."
        currency="INR"
        decimals={decimals}
        value={value.homeLoan}
        onChange={(homeLoan) => onChange({ homeLoan })}
        error={errors.homeLoan}
      />
    </>
  );
}

function gainStep(line: GainLine): Step {
  const off = [
    ...(line.exemption > 0 ? [`${rupees(toMinor(line.exemption))} unused exemption`] : []),
    ...(line.free > 0 ? [`${rupees(toMinor(line.free))} not taxed`] : []),
  ];
  const amount = rupees(toMinor(line.amount));
  return {
    label: `Tax on gains: ${GAIN_NAME[line.key]}`,
    working: `${line.rate}% of ${off.length > 0 ? `(${[amount, ...off].join(' − ')})` : amount}`,
    result: exact(line.tax),
  };
}

/** From the slabs to the tax for the year, for "How we worked this out". */
export function incomeTaxSteps(tax: IncomeTax): Step[] {
  const steps: Step[] = [
    {
      label: 'Tax on the slabs',
      working:
        tax.lines
          .filter((l) => l.rate > 0)
          .map((l) => `${l.rate}% of ${rupees(toMinor(l.to - l.from))}`)
          .join(' + ') || 'nothing in the taxed slabs',
      result: exact(tax.slabTax),
    },
    ...tax.gains.map(gainStep),
  ];
  const both = [exact(tax.slabTax), ...(tax.gainsTax > 0 ? [exact(tax.gainsTax)] : [])].join(' + ');
  if (tax.rebate > 0) {
    steps.push({
      label: tax.rebateRelief
        ? `Rebate, section 156 (earlier 87A): tax limited to the income over ₹${tax.rebateLine / 100_000} lakh`
        : 'Rebate, section 156 (earlier 87A)',
      working: `${both} − ${exact(tax.rebate)}`,
      result: exact(tax.afterRebate),
    });
  } else if (tax.gainsTax > 0 && tax.slabTax > 0) {
    steps.push({
      label: 'Tax on the slabs and gains',
      working: both,
      result: exact(tax.afterRebate),
    });
  }
  if (tax.surcharge > 0) {
    const relief = tax.surchargeRelief > 0;
    // The tax on gains never bears more than 15%, so it can have its own rate.
    const split = tax.gainsTax > 0 && tax.gainsSurchargeRate !== tax.surchargeRate;
    const full = split
      ? `${tax.surchargeRate}% of ${exact(tax.afterRebate - tax.gainsTax)} + ${tax.gainsSurchargeRate}% of ${exact(tax.gainsTax)}`
      : `${tax.surchargeRate}% of ${exact(tax.afterRebate)}`;
    steps.push({
      label: `Surcharge at ${tax.surchargeRate}%${split ? `, ${tax.gainsSurchargeRate}% on gains` : ''}${relief ? ', after marginal relief' : ''}`,
      working: `${full}${relief ? ` − ${exact(tax.surchargeRelief)}` : ''}`,
      result: exact(tax.surcharge),
    });
  }
  if (tax.cess > 0) {
    steps.push({
      label: 'Health and education cess',
      working: `${tax.cessPercent}% of ${exact(tax.afterRebate + tax.surcharge)}`,
      result: exact(tax.cess),
    });
  }
  steps.push({
    label: 'Income tax, a year',
    working: `${exact(tax.exact)}, rounded to ₹10`,
    result: rupees(toMinor(tax.total)),
  });
  return steps;
}
