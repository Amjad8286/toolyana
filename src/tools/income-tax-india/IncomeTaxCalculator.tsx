'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { BudgetComparison } from '@/components/calculator/BudgetComparison';
import { CalculatorLink } from '@/components/calculator/CalculatorLink';
import { CompareTable } from '@/components/calculator/CompareTable';
import { AgeField, incomeTaxSteps, OldRegimeDeductions } from '@/components/calculator/IndiaTax';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { ResultActions } from '@/components/calculator/ResultActions';
import {
  CalculatorLayout,
  CalculatorRoot,
  FormulaDetails,
  InputsNotice,
  InputsPanel,
  MoreOptions,
  ResultPanel,
  TablePanel,
  type Step,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { MoneyField, Segmented, SelectField } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { localIsoDate } from '@/lib/calculator/effective';
import { formatDate } from '@/lib/calculator/format';
import { toMinor } from '@/lib/calculator/money';
import { slabsFor } from '@/lib/india-tax/logic';
import { CHECKED, INCOME_TAX_SOURCES, PROPOSED, TAX_YEARS } from '@/lib/india-tax/rates';
import { GAIN_NAME, REGIME_NAME, rupees } from '@/lib/india-tax/text';
import {
  calculateTax,
  compareWithBudget,
  type RegimeTax,
  type TaxErrors,
  type TaxInput,
  type TaxResult,
  type Work,
} from './logic';
import { EXAMPLE, SCHEMA, TAX_ID } from './state';
import { balanceText, taxText } from './summary';

const SLUG = 'income-tax-calculator-india';

type Update = (patch: Partial<TaxInput>) => void;
type Fields = { state: TaxInput; update: Update; errors: TaxErrors };

const FIELD_NAMES: Partial<Record<keyof TaxInput, string>> = {
  year: 'tax year',
  age: 'age',
  salary: 'salary',
  other: 'other income',
  paid: 'tax already paid',
  show: 'regime to show',
  rent: 'rent',
  propertyTax: 'property tax',
  rentLoan: 'loan interest on the let home',
  work: 'kind of business',
  receiptsBank: 'receipts by bank',
  receiptsCash: 'receipts in cash',
  profit: 'profit',
  listedShort: 'short-term gains',
  listedLong: 'long-term gains on shares',
  otherLong: 'other long-term gains',
  employerNps: 'employer’s NPS',
  exemptPay: 'exempt pay',
  professionalTax: 'professional tax',
  investments: '80C investments',
  healthSelf: 'health insurance',
  healthParents: 'parents’ health insurance',
  ownNps: 'your NPS',
  homeLoan: 'home-loan interest',
  interest: 'deposit interest',
  otherOff: 'other deductions',
};

const RENT: (keyof TaxInput)[] = ['rent', 'propertyTax', 'rentLoan'];
const GAINS: (keyof TaxInput)[] = ['listedShort', 'listedLong', 'otherLong'];
const DEDUCTIONS: (keyof TaxInput)[] = [
  'employerNps',
  'exemptPay',
  'professionalTax',
  'investments',
  'healthSelf',
  'healthParents',
  'parentsSenior',
  'ownNps',
  'homeLoan',
  'interest',
  'otherOff',
];
/** What is asked about each kind of work: the rest is hidden, and doesn't count as changed. */
const WORK: Record<Work, (keyof TaxInput)[]> = {
  none: ['work'],
  profession: ['work', 'receiptsBank', 'receiptsCash'],
  business: ['work', 'receiptsBank', 'receiptsCash'],
  actual: ['work', 'profit'],
};

const noSubscription = () => () => {};
/** Whole rupees, as text. */
const rs = (amount: number) => rupees(toMinor(amount));
const minus = (paise: number) => (paise > 0 ? `−${rupees(paise)}` : rupees(0));
const signed = (paise: number) => (paise < 0 ? `−${rupees(-paise)}` : rupees(paise));

export default function IncomeTaxCalculator() {
  const calc = useCalculatorState({ id: TAX_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  // The visitor's date, to say when the next year has begun; the HTML is built with the checked one.
  const today = useSyncExternalStore(
    noSubscription,
    () => localIsoDate(),
    () => CHECKED,
  );
  const outcome = calculateTax(state, { date: today });
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: TaxErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const fields: Fields = { state, update, errors };
  const section = (keys: (keyof TaxInput)[]) => ({
    changed: countChanged(state, EXAMPLE, keys),
    problem: hasProblem(errors, keys),
  });

  const headlineLabel = `Income tax, ${state.year}`;
  const headlineValue = result ? rs(result.shown.tax.total) : '—';
  const period = TAX_YEARS.find((y) => y.value.label === state.year);

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof TaxInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your income for the year"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            {TAX_YEARS.length > 1 && (
              <div>
                <FieldLabel id="tax-year" as="span" labelId="tax-year-label" label="Tax year" />
                <Segmented
                  label="Tax year"
                  labelledBy="tax-year-label"
                  value={state.year}
                  onChange={(year) => update({ year })}
                  options={TAX_YEARS.map(({ value }) => ({
                    value: value.label,
                    label: value.label,
                  }))}
                />
              </div>
            )}
            {period?.effectiveTo && (
              <p className="text-sm leading-6 text-fg-muted">
                Income from {formatDate(period.effectiveFrom)} to {formatDate(period.effectiveTo)},
                for people resident in India.
              </p>
            )}
            <AgeField id="tax-age" value={state.age} onChange={(age) => update({ age })} />
            <MoneyField
              id="tax-salary"
              label="Salary or pension"
              info="All your pay for the year before any deduction: “Gross salary” in Form 130 (earlier Form 16). The standard deduction comes off by itself."
              currency="INR"
              decimals={0}
              value={state.salary}
              onChange={(salary) => update({ salary })}
              error={errors.salary}
            />
            <MoneyField
              id="tax-other"
              label="Interest, dividends and other income"
              info="Income taxed at the slab rates: interest on savings, deposits and bonds, dividends, and short-term gains on anything but listed shares and equity funds."
              currency="INR"
              decimals={0}
              value={state.other}
              onChange={(other) => update({ other })}
              error={errors.other}
            />
            <MoneyField
              id="tax-paid"
              label="Tax already paid"
              info="TDS, TCS and any advance tax for the year. Form 168 (earlier Form 26AS) on the income tax site lists them."
              currency="INR"
              decimals={0}
              value={state.paid}
              onChange={(paid) => update({ paid })}
              error={errors.paid}
              hint="TDS from your pay and bank, TCS and advance tax."
            />
            <div>
              <FieldLabel
                id="tax-show"
                as="span"
                labelId="tax-show-label"
                label="Show"
                info="The new regime (section 202, earlier 115BAC) is the default: lower rates, few deductions. The old one keeps deductions such as HRA, 80C and 80D. You choose in your return."
              />
              <Segmented
                label="Show"
                labelledBy="tax-show-label"
                value={state.show}
                onChange={(show) => update({ show })}
                options={[
                  { value: 'lower', label: 'Lower tax' },
                  { value: 'new', label: 'New regime' },
                  { value: 'old', label: 'Old regime' },
                ]}
              />
            </div>

            <MoreOptions title="Deductions" {...section(DEDUCTIONS)}>
              <DeductionFields {...fields} />
            </MoreOptions>
            <MoreOptions title="Rent from property" {...section(RENT)}>
              <RentFields {...fields} />
            </MoreOptions>
            <MoreOptions title="Freelance or business income" {...section(WORK[state.work])}>
              <WorkFields {...fields} />
            </MoreOptions>
            <MoreOptions title="Capital gains" {...section(GAINS)}>
              <GainFields {...fields} />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="tax-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            aside={
              result && (
                <>
                  {result.shown.regime === 'new' ? 'New regime' : 'Old regime'}
                  {result.paid > 0 && ` · ${balanceText(result.shown.balance)}`}
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see your tax.'
                : 'Enter your income to see your tax in both regimes.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <Regimes result={result} />}
            visual={
              result && (
                <div className="space-y-4 empty:hidden">
                  <BudgetComparison
                    year={result.year}
                    proposal={PROPOSED}
                    taxes={compareWithBudget(state, PROPOSED)}
                  />
                  <Notes result={result} />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? taxText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} />}
            sources={
              <SourceNote
                checked={CHECKED}
                sources={[INCOME_TAX_SOURCES.act, INCOME_TAX_SOURCES.financeAct]}
              />
            }
          />
        }
        after={result ? <SlabTable result={result} /> : undefined}
      />

      <StickyResultBar targetId="tax-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel}: ${headlineValue} in the ${REGIME_NAME[result.shown.regime]}.${
                result.paid > 0 ? ` ${balanceText(result.shown.balance)}.` : ''
              }`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function DeductionFields({ state, update, errors }: Fields) {
  const senior = state.age !== 'under60';
  return (
    <>
      <MoneyField
        id="tax-employer-nps"
        label="Your employer’s NPS contribution"
        info="Section 124 (earlier 80CCD(2)). It is part of your gross salary and comes off in both regimes: up to 14% of basic pay in the new one, and 10% in the old one unless you work for a government."
        currency="INR"
        decimals={0}
        words={false}
        value={state.employerNps}
        onChange={(employerNps) => update({ employerNps })}
        error={errors.employerNps}
        hint="Counts in both regimes. Enter it only up to its limit, 14% of basic pay."
      />
      <fieldset className="space-y-5 border-t border-line pt-4">
        <legend className="sr-only">Only in the old regime</legend>
        <p aria-hidden="true" className="font-semibold text-fg">
          Only in the old regime
        </p>
        <MoneyField
          id="tax-exempt-pay"
          label="HRA, LTA and other exempt pay"
          info="The part of your house rent allowance, leave travel and similar pay that is tax-free, as in Form 130 (earlier Form 16)."
          currency="INR"
          decimals={0}
          value={state.exemptPay}
          onChange={(exemptPay) => update({ exemptPay })}
          error={errors.exemptPay}
          hint={
            <>
              The exempt part only. The{' '}
              <CalculatorLink slug="in-hand-salary-calculator">
                in-hand salary calculator
              </CalculatorLink>{' '}
              works it out from your rent.
            </>
          }
        />
        <OldRegimeDeductions
          idPrefix="tax"
          value={state}
          onChange={update}
          errors={errors}
          investmentsHint="Count your own PF in it."
          decimals={0}
        />
        <MoneyField
          id="tax-interest"
          label={senior ? 'Interest on savings and deposits' : 'Interest on savings accounts'}
          info={
            senior
              ? 'Section 153 (earlier 80TTB): up to ₹50,000 of interest from banks, co-operative banks and the post office, from age 60.'
              : 'Section 153 (earlier 80TTA): up to ₹10,000 of interest on savings accounts. Interest on fixed deposits doesn’t count.'
          }
          currency="INR"
          decimals={0}
          words={false}
          value={state.interest}
          onChange={(interest) => update({ interest })}
          error={errors.interest}
          hint="The part of your other income above that is this interest."
        />
        <MoneyField
          id="tax-professional"
          label="Professional tax"
          currency="INR"
          decimals={0}
          words={false}
          value={state.professionalTax}
          onChange={(professionalTax) => update({ professionalTax })}
          error={errors.professionalTax}
          hint="A state tax taken from your pay, at most ₹2,500 a year."
        />
        <MoneyField
          id="tax-other-off"
          label="Other deductions"
          info="Such as interest on an education loan (section 129, earlier 80E) and the part of donations that counts (section 133, earlier 80G)."
          currency="INR"
          decimals={0}
          value={state.otherOff}
          onChange={(otherOff) => update({ otherOff })}
          error={errors.otherOff}
        />
      </fieldset>
    </>
  );
}

function RentFields({ state, update, errors }: Fields) {
  return (
    <>
      <MoneyField
        id="tax-rent"
        label="Rent you received"
        currency="INR"
        decimals={0}
        value={state.rent}
        onChange={(rent) => update({ rent })}
        error={errors.rent}
        hint="For the whole year. 30% comes off for repairs, whatever you spent."
      />
      <MoneyField
        id="tax-property-tax"
        label="Property tax you paid on it"
        currency="INR"
        decimals={0}
        words={false}
        value={state.propertyTax}
        onChange={(propertyTax) => update({ propertyTax })}
        error={errors.propertyTax}
      />
      <MoneyField
        id="tax-rent-loan"
        label="Interest on that home’s loan"
        info="Interest can turn the rent into a loss. In the old regime up to ₹2,00,000 of a loss comes off your other income; in the new regime none of it does."
        currency="INR"
        decimals={0}
        value={state.rentLoan}
        onChange={(rentLoan) => update({ rentLoan })}
        error={errors.rentLoan}
      />
    </>
  );
}

function WorkFields({ state, update, errors }: Fields) {
  return (
    <>
      <SelectField
        id="tax-work"
        label="How your profit is worked out"
        info="Under section 58 (earlier 44AD and 44ADA) a small business or a listed profession can pay tax on a share of its receipts instead of keeping books. If you really earned more than that share, enter your actual profit."
        value={state.work}
        onChange={(work) => update({ work })}
        options={[
          { value: 'none', label: 'None' },
          { value: 'profession', label: 'Profession: half of receipts' },
          { value: 'business', label: 'Business: 6% or 8%' },
          { value: 'actual', label: 'Actual profit' },
        ]}
        hint={
          state.work === 'profession'
            ? 'For doctors, lawyers, engineers, architects, accountants, company secretaries, interior designers, and IT and technical consultants.'
            : state.work === 'business'
              ? 'Not for commission, brokerage or an agency.'
              : undefined
        }
      />
      {(state.work === 'profession' || state.work === 'business') && (
        <>
          <MoneyField
            id="tax-receipts-bank"
            label="Receipts by bank, UPI or card"
            currency="INR"
            decimals={0}
            value={state.receiptsBank}
            onChange={(receiptsBank) => update({ receiptsBank })}
            error={errors.receiptsBank}
          />
          <MoneyField
            id="tax-receipts-cash"
            label="Receipts in cash"
            currency="INR"
            decimals={0}
            value={state.receiptsCash}
            onChange={(receiptsCash) => update({ receiptsCash })}
            error={errors.receiptsCash}
          />
        </>
      )}
      {state.work === 'actual' && (
        <MoneyField
          id="tax-profit"
          label="Profit for the year"
          currency="INR"
          decimals={0}
          value={state.profit}
          onChange={(profit) => update({ profit })}
          error={errors.profit}
          hint="After expenses, from your books. A loss isn’t covered here."
        />
      )}
    </>
  );
}

function GainFields({ state, update, errors }: Fields) {
  return (
    <>
      <p className="text-sm leading-6 text-fg-muted">
        Enter each after taking off this year’s losses and those brought forward.
      </p>
      <MoneyField
        id="tax-listed-short"
        label="Listed shares and equity funds, held up to a year"
        info="Section 196 (earlier 111A): taxed at 20%."
        currency="INR"
        decimals={0}
        value={state.listedShort}
        onChange={(listedShort) => update({ listedShort })}
        error={errors.listedShort}
      />
      <MoneyField
        id="tax-listed-long"
        label="Listed shares and equity funds, held longer"
        info="Section 198 (earlier 112A): taxed at 12.5% above ₹1,25,000 a year."
        currency="INR"
        decimals={0}
        value={state.listedLong}
        onChange={(listedLong) => update({ listedLong })}
        error={errors.listedLong}
      />
      <MoneyField
        id="tax-other-long"
        label="Property, gold and other long-term gains"
        info="Section 197 (earlier 112): taxed at 12.5%. Long-term means held for more than two years, or one year for listed securities."
        currency="INR"
        decimals={0}
        value={state.otherLong}
        onChange={(otherLong) => update({ otherLong })}
        error={errors.otherLong}
        hint="Short-term gains on these go under other income."
      />
    </>
  );
}

function Explanation({ result }: { result: TaxResult }) {
  const { shown, better, saving, paid } = result;
  const other = REGIME_NAME[shown.regime === 'new' ? 'old' : 'new'];
  const { balance } = shown;
  return (
    <>
      On a total income of {rs(shown.totalIncome)}, the {REGIME_NAME[shown.regime]} comes to{' '}
      <strong className="font-semibold text-fg">
        {shown.tax.total === 0 ? 'no tax' : rs(shown.tax.total)}
      </strong>
      {better === null
        ? `, the same as the ${other}.`
        : better === shown.regime
          ? `, ${rs(saving)} less than the ${other}.`
          : `. The ${other} would be ${rs(saving)} less.`}
      {paid > 0 &&
        (balance > 0
          ? ` You have paid ${rs(paid)}, so ${rs(balance)} is left to pay.`
          : balance < 0
            ? ` You have paid ${rs(paid)}, so ${rs(-balance)} comes back to you.`
            : ` The ${rs(paid)} you have paid covers it.`)}
    </>
  );
}

function Regimes({ result }: { result: TaxResult }) {
  const { regimes, better, paid, notes } = result;
  const cols: RegimeTax[] = [regimes.new, regimes.old];
  const row = (label: ReactNode, value: (r: RegimeTax) => ReactNode, strong = false) => ({
    label,
    values: cols.map(value),
    strong,
  });
  const any = (amount: (r: RegimeTax) => number) => cols.some((r) => amount(r) > 0);
  return (
    <div>
      <CompareTable
        caption="New or old regime"
        columns={['New regime', 'Old regime']}
        best={better === 'new' ? 0 : better === 'old' ? 1 : undefined}
        bestLabel="Lower"
        rows={[
          row('Total income', (r) => rs(r.totalIncome)),
          row('Tax on the slabs', (r) => rupees(r.tax.slabTax)),
          ...(any((r) => r.tax.gainsTax)
            ? [row('Tax on gains', (r) => rupees(r.tax.gainsTax))]
            : []),
          ...(any((r) => r.tax.rebate) ? [row('Rebate', (r) => minus(r.tax.rebate))] : []),
          ...(any((r) => r.tax.surcharge)
            ? [row('Surcharge', (r) => rupees(r.tax.surcharge))]
            : []),
          ...(any((r) => r.tax.cess) ? [row('Cess, 4%', (r) => rupees(r.tax.cess))] : []),
          row('Income tax', (r) => rs(r.tax.total), true),
          ...(paid > 0
            ? [
                row('Already paid', () => minus(toMinor(paid))),
                row(
                  'Left to pay',
                  ({ balance }) => (balance < 0 ? `Refund ${rs(-balance)}` : rs(balance)),
                  true,
                ),
              ]
            : []),
        ]}
      />
      {notes.oldCountsNothing && better !== 'old' && (
        <p className="mt-2 text-sm leading-6 text-fg-muted">
          The old regime counts no deductions here yet. Add yours under “Deductions” for a fair
          comparison.
        </p>
      )}
    </div>
  );
}

function Notes({ result }: { result: TaxResult }) {
  const { notes, shown, business, returnDue, rules, year } = result;
  const isNew = shown.regime === 'new';
  const line = rs(rules.newRegime.rebate.incomeUpTo);
  return (
    <>
      {notes.outdated && (
        <Alert tone="warning">
          These are the rules for tax year {year}. The next year has begun, and its rates haven’t
          been added yet.
        </Alert>
      )}
      {isNew && notes.gainsCrossLine && (
        <Alert tone="info">
          Your gains take your total income over {line}: even the part of them that isn’t taxed
          counts towards that line. Without them it would be {rs(notes.gainsCrossLine.without)}, and
          the new regime’s tax would be nil.
        </Alert>
      )}
      {isNew && !notes.gainsCrossLine && notes.rebateLine && (
        <Alert tone="info">
          Your total income is {rs(notes.rebateLine.over)} over {line}. Up to that line the rebate
          takes the tax to nil. Just above it, relief limits the tax to the income over the line,
          plus 4% cess.
        </Alert>
      )}
      {isNew && notes.gainsNotRebated && (
        <Alert tone="info">
          Up to {line} the rebate takes off the tax on the slabs, but not the tax on these gains.
        </Alert>
      )}
      {shown.lossUnused > 0 && (
        <Alert tone="info">
          {isNew
            ? `The new regime doesn’t count your ${rupees(shown.lossUnused)} loss from rent, this year or later. The old one takes up to ${rs(rules.oldRegime.houseLoss)} a year off your other income.`
            : `${rupees(shown.lossUnused)} of your loss from property isn’t used this year. It can come off income from property for the next eight years.`}
        </Alert>
      )}
      {!isNew && (
        <Alert tone="info">
          {business.income > 0
            ? `The new regime applies unless you choose the old one by the return’s due date, ${formatDate(returnDue)} without an audit. With business income the choice then stays, and you can go back to the new regime only once.`
            : `The new regime applies unless you choose the old one in a return filed by ${formatDate(returnDue)}.`}
        </Alert>
      )}
      {notes.advanceTax && (
        <p className="text-sm leading-6 text-fg-muted">
          <strong className="font-semibold text-fg">Advance tax:</strong> with{' '}
          {rs(rules.advanceTaxFrom)} or more to pay after TDS, it is due during the year,{' '}
          {notes.advanceTax === 'march'
            ? 'all of it by 15 March on this scheme.'
            : '15% by 15 June, 45% by 15 September, 75% by 15 December and all by 15 March.'}{' '}
          Interest for paying late isn’t included here.
        </p>
      )}
    </>
  );
}

/** A slab as people say it: "Up to ₹4 lakh", "₹4–8 lakh", "Above ₹24 lakh". */
function slabName(from: number, upTo: number | null): string {
  const lakh = (amount: number) => amount / 100_000;
  if (upTo === null) return `Above ₹${lakh(from)} lakh`;
  return from === 0 ? `Up to ₹${lakh(upTo)} lakh` : `₹${lakh(from)}–${lakh(upTo)} lakh`;
}

function SlabTable({ result }: { result: TaxResult }) {
  const { shown, rules, age } = result;
  const { tax } = shown;
  const slabs = slabsFor(shown.regime, age, rules);
  return (
    <TablePanel
      title={`Slab by slab, ${REGIME_NAME[shown.regime]}`}
      note="Each rate applies only to the income inside its slab, not to all of it. The total is before any rebate, surcharge and cess."
    >
      <CompareTable
        caption={`Tax in each slab, ${REGIME_NAME[shown.regime]}`}
        hideCaption
        columns={['Rate', 'Your income', 'Tax']}
        rows={[
          ...slabs.map(({ upTo, rate }, i) => {
            const from = i === 0 ? 0 : slabs[i - 1]!.upTo!;
            const own = tax.lines[i];
            return {
              label: slabName(from, upTo),
              values: [
                rate === 0 ? 'Nil' : `${rate}%`,
                own ? rs(own.to - own.from) : '—',
                own ? rupees(own.tax) : '—',
              ],
            };
          }),
          ...tax.gains.map((gain) => ({
            label: (
              <>
                {GAIN_NAME[gain.key]}
                {gain.exemption + gain.free > 0 && (
                  <span className="block text-xs text-fg-subtle">
                    {rs(gain.exemption + gain.free)} of it isn’t taxed
                  </span>
                )}
              </>
            ),
            values: [`${gain.rate}%`, rs(gain.amount), rupees(gain.tax)],
          })),
          {
            label: 'Total',
            values: ['', rs(shown.totalIncome), rupees(tax.slabTax + tax.gainsTax)],
            strong: true,
          },
        ]}
      />
    </TablePanel>
  );
}

function Formula({ result }: { result: TaxResult }) {
  const { shown, house, business, other, paid, rules, regimes } = result;
  const { salary, tax, deductions: d } = shown;
  const isNew = shown.regime === 'new';
  const steps: Step[] = [];
  const adds: string[] = [];

  if (salary.gross > 0) {
    steps.push({
      label: 'Salary or pension',
      working: [
        rupees(salary.gross),
        ...(salary.exempt > 0 ? [`${rupees(salary.exempt)} exempt pay`] : []),
        `${rupees(salary.standard)} standard deduction`,
        ...(salary.professionalTax > 0
          ? [`${rupees(salary.professionalTax)} professional tax`]
          : []),
      ].join(' − '),
      result: rupees(salary.net),
    });
    adds.push(`${rupees(salary.net)} salary`);
  }
  if (house.rent > 0 || house.propertyTax > 0 || house.loan > 0) {
    steps.push({
      label: 'Rent from property',
      working: [
        rupees(house.rent),
        ...(house.propertyTax > 0 ? [`${rupees(house.propertyTax)} property tax`] : []),
        ...(house.thirty > 0 ? [`${rupees(house.thirty)} (${rules.rentDeductionPercent}%)`] : []),
        ...(house.loan > 0 ? [`${rupees(house.loan)} loan interest`] : []),
      ].join(' − '),
      result: signed(house.let),
    });
  }
  if (house.let < 0 || shown.ownHome > 0) {
    steps.push({
      label: 'Property income that counts',
      working: isNew
        ? 'a loss doesn’t count in the new regime'
        : `${signed(house.let)}${shown.ownHome > 0 ? ` − ${rupees(shown.ownHome)} interest on your own home` : ''}, a loss up to ${rs(rules.oldRegime.houseLoss)}`,
      result: signed(shown.house),
    });
  }
  if (shown.house > 0) adds.push(`${rupees(shown.house)} rent`);
  if (business.income > 0) {
    const { profession, business: shop } = rules.presumptive;
    steps.push({
      label: 'Freelance or business income',
      working:
        business.work === 'profession'
          ? `${profession.percent}% of ${rupees(business.bank + business.cash)}`
          : business.work === 'business'
            ? `${shop.bankPercent}% of ${rupees(business.bank)} + ${shop.cashPercent}% of ${rupees(business.cash)}`
            : 'your profit',
      result: rupees(business.income),
    });
    adds.push(`${rupees(business.income)} business`);
  }
  if (other > 0) adds.push(`${rupees(other)} other income`);
  const gains = toMinor(shown.gains.listedShort + shown.gains.long + shown.gains.listedLong);
  if (gains > 0) adds.push(`${rupees(gains)} gains`);

  const names: [number, string][] = [
    [shown.house < 0 ? -shown.house : 0, 'loss from property'],
    [d.employerNps, 'employer’s NPS'],
    [d.investments, '80C'],
    [d.health, '80D'],
    [d.ownNps, 'your NPS'],
    [d.interest, 'deposit interest'],
    [d.other, 'other deductions'],
  ];
  const off = names.filter(([amount]) => amount > 0);
  const claimed = off.reduce((sum, [amount]) => sum + amount, 0);
  const took = shown.deducted + Math.max(0, -shown.house);
  steps.push({
    label: `Total income, ${REGIME_NAME[shown.regime]}`,
    working: `${[adds.join(' + ') || rupees(0), ...off.map(([amount, name]) => `${rupees(amount)} ${name}`)].join(' − ')}${
      took < claimed ? ' (as far as there is income to take them from)' : ''
    }, rounded to ₹10`,
    result: rs(shown.totalIncome),
  });
  steps.push(...incomeTaxSteps(tax));
  if (paid > 0) {
    steps.push({
      label: shown.balance < 0 ? 'Refund due' : 'Left to pay',
      working: `${rs(Math.max(tax.total, paid))} − ${rs(Math.min(tax.total, paid))}, rounded to ₹10`,
      result: rs(Math.abs(shown.balance)),
    });
  }

  const sharedExemption = Object.values(regimes).some(
    (r) => r.tax.gains.length > 1 && r.tax.gains.some((g) => g.exemption > 0),
  );
  const reliefOnGains = tax.gains.length > 0 && tax.surchargeRelief > 0;
  return (
    <FormulaDetails steps={steps}>
      <p>Total income, tax and what is left to pay are rounded to the nearest ₹10 (section 516).</p>
      {sharedExemption && (
        <p>
          The Act doesn’t say which gains the unused basic exemption comes off first. This takes the
          20% ones first, then other long-term gains, then listed ones, which costs least.
        </p>
      )}
      {reliefOnGains && (
        <p>
          The Act doesn’t say how relief at a surcharge threshold treats a mix of gains and other
          income. This keeps the gains and compares with less of the other income.
        </p>
      )}
      <p>
        Not covered: crypto and lottery winnings (taxed at 30%), agricultural income, the choice of
        20% with indexation for property bought before 23 July 2024, the deduction from a family
        pension, the 15% limit on surcharge for dividends, interest for paying late, and people who
        aren’t resident in India.
      </p>
    </FormulaDetails>
  );
}
