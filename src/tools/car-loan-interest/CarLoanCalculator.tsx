'use client';

import type { ReactNode } from 'react';
import { CalculatorLink } from '@/components/calculator/CalculatorLink';
import { CompareTable } from '@/components/calculator/CompareTable';
import { LimitMeter } from '@/components/calculator/LimitMeter';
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
  type Step,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import {
  DeductionFields,
  FilingStatusField,
  MagiField,
  TaxComparison,
  TaxNotes,
  TaxYearField,
  taxSteps,
} from '@/components/calculator/UsTax';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { ExternalLink } from '@/components/ui/ExternalLink';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, MoneyField, NumberField, Segmented, SelectField } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { formatPercent } from '@/lib/calculator/format';
import { CHECKED, DEDUCTIONS, TAX_YEAR_LIST, yearRules, yearSources } from '@/lib/us-tax/rates';
import { usd } from '@/lib/us-tax/text';
import {
  calculateCarLoan,
  MAX_APR,
  MAX_MONTHS,
  MONTHS,
  type CarLoanErrors,
  type CarLoanInput,
  type CarLoanResult,
} from './logic';
import { SOURCES, VIN_DECODER, type SourceKey } from './rates';
import { CAR_ID, EXAMPLE, SCHEMA } from './state';
import { BLOCKED_REASON, carText, MONTH_NAME, quietReason } from './summary';

const SLUG = 'car-loan-interest-deduction-calculator';

type Update = (patch: Partial<CarLoanInput>) => void;

const FIELD_NAMES: Partial<Record<keyof CarLoanInput, string>> = {
  year: 'tax year',
  status: 'filing status',
  magi: 'MAGI',
  method: 'where the interest comes from',
  amount: 'amount financed',
  rate: 'yearly rate',
  term: 'number of payments',
  firstMonth: 'first payment month',
  firstYear: 'first payment year',
  interest: 'interest paid',
  excluded: 'part that doesn’t count',
  itemized: 'itemized deductions',
  otherDeductions: 'other deductions',
};

const MORE_OPTIONS: (keyof CarLoanInput)[] = ['itemized', 'otherDeductions'];

const RULE = DEDUCTIONS.value.car;

export default function CarLoanCalculator() {
  const calc = useCalculatorState({ id: CAR_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  const outcome = calculateCarLoan(state);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: CarLoanErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const rules = yearRules(state.year);

  const headlineLabel = `Estimated federal tax saved, ${state.year}`;
  const headlineValue = result ? usd(result.chosen.change.saved) : '—';

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof CarLoanInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your income and car loan"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <TaxYearField
              id="car-year"
              value={state.year}
              onChange={(year) => update({ year })}
              info="The deduction runs from 2025 to 2028. Interest counts in the year you pay it."
            />
            <FilingStatusField
              id="car-status"
              value={state.status}
              onChange={(status) => update({ status })}
            />
            <MagiField
              id="car-magi"
              value={state.magi}
              onChange={(magi) => update({ magi })}
              error={errors.magi}
            />
            <LoanFields state={state} update={update} errors={errors} />
            <Checks state={state} update={update} />
            <MoreOptions
              changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}
              problem={hasProblem(errors, MORE_OPTIONS)}
            >
              <DeductionFields
                idPrefix="car"
                itemized={state.itemized}
                otherDeductions={state.otherDeductions}
                onChange={update}
                errors={errors}
                standardDeduction={rules.standardDeduction[state.status] * 100}
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="car-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={
              result?.chosen.estimate && (
                <Badge tone="warning">Estimate: {Number(state.year) - 1} brackets</Badge>
              )
            }
            aside={
              result && (
                <>
                  Deduction {usd(result.chosen.line.deduction)}
                  {result.loan && <> · Monthly payment {usd(result.loan.payment)}</>}
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see your saving.'
                : state.method === 'loan'
                  ? 'Enter your MAGI and the loan to see how much federal income tax you’d save.'
                  : 'Enter your MAGI and the interest to see how much federal income tax you’d save.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <Breakdown result={result} />}
            visual={
              result && (
                <div className="space-y-5">
                  <Meters result={result} />
                  <Notes result={result} />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? carText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} state={state} />}
            sources={<SourceNote checked={CHECKED} sources={sourcesFor(state)} />}
          />
        }
      />

      <StickyResultBar targetId="car-result" label="Estimated tax saved" value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel}: ${headlineValue}. Deduction ${usd(result.chosen.line.deduction)}.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function sourcesFor(state: CarLoanInput) {
  const keys: SourceKey[] = ['regulations', 'schedule1a', ...yearSources(state.year)];
  return keys.map((key) => SOURCES[key]);
}

function LoanFields({
  state,
  update,
  errors,
}: {
  state: CarLoanInput;
  update: Update;
  errors: CarLoanErrors;
}) {
  const fromLoan = state.method === 'loan';
  const amount = (
    <MoneyField
      id="car-amount"
      label="Amount financed"
      info="The amount you borrowed, from your loan contract: the price, taxes, fees and extras, less your down payment and trade-in."
      currency="USD"
      decimals={0}
      value={state.amount}
      onChange={(value) => update({ amount: value })}
      error={errors.amount}
    />
  );
  // Once part of the loan doesn't count, a statement's interest has to be split by the loan's size.
  const splits = state.excluded !== '' && state.excluded > 0;
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel
          id="car-method"
          as="span"
          labelId="car-method-label"
          label="Where the interest comes from"
        />
        <Segmented
          label="Where the interest comes from"
          labelledBy="car-method-label"
          value={state.method}
          onChange={(method) => update({ method })}
          options={[
            { value: 'loan', label: 'My loan' },
            { value: 'statement', label: 'My lender’s statement' },
          ]}
        />
      </div>

      {fromLoan ? (
        <>
          {amount}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <NumberField
              id="car-rate"
              label="Yearly rate (APR)"
              suffix="%"
              value={state.rate}
              onChange={(rate) => update({ rate })}
              min={0}
              max={MAX_APR}
              step={0.01}
              error={errors.rate}
            />
            <NumberField
              id="car-term"
              label="Monthly payments in all"
              value={state.term}
              onChange={(term) => update({ term })}
              min={1}
              max={MAX_MONTHS}
              step={1}
              error={errors.term}
              hint="Six years is 72."
            />
            <SelectField
              id="car-first-month"
              label="First payment: month"
              value={state.firstMonth}
              onChange={(firstMonth) => update({ firstMonth })}
              options={MONTHS.map((month) => ({ value: month, label: MONTH_NAME[month] }))}
            />
            <SelectField
              id="car-first-year"
              label="First payment: year"
              value={state.firstYear}
              onChange={(firstYear) => update({ firstYear })}
              options={TAX_YEAR_LIST.map((year) => ({ value: year, label: year }))}
            />
          </div>
        </>
      ) : (
        <MoneyField
          id="car-interest"
          label={`Interest you paid in ${state.year}`}
          info="Lenders report interest of $600 or more on Form 1098-VLI, and send your copy by January 31. For less, ask the lender or add up your monthly statements. With two qualifying loans, add them together."
          currency="USD"
          value={state.interest}
          onChange={(interest) => update({ interest })}
          error={errors.interest}
          hint={
            state.year === '2025'
              ? 'For 2025, lenders could show the total on a statement or in your online account instead of a form.'
              : 'From Form 1098-VLI, or your lender’s own statement.'
          }
        />
      )}

      <MoneyField
        id="car-excluded"
        label="Part of the loan that doesn’t count"
        info={
          <>
            Money you borrowed for something other than this vehicle: what you still owed on a
            trade-in, collision or liability insurance, a trailer, or cash back. Take your down
            payment off it first: with $6,000 owed on the old car and $4,000 down, enter $2,000. If
            you refinanced, enter what you borrowed above the old loan’s balance.
          </>
        }
        currency="USD"
        decimals={0}
        value={state.excluded}
        onChange={(excluded) => update({ excluded })}
        error={errors.excluded}
        hint="Sales tax, fees, warranties, service plans and GAP cover do count: leave them out of this."
      />
      {!fromLoan && splits && amount}
    </div>
  );
}

function Checks({ state, update }: { state: CarLoanInput; update: Update }) {
  const small = (text: string) => <span className="block text-xs text-fg-subtle">{text}</span>;
  return (
    <fieldset className="space-y-1">
      <legend className="mb-2 text-sm font-medium text-fg">Does your loan qualify?</legend>
      <Checkbox
        id="car-date"
        checked={state.after2024}
        onChange={(after2024) => update({ after2024 })}
        label={
          <>
            I took out the loan after December 31, 2024
            {small('To buy this vehicle, and secured by it. Leases don’t count.')}
          </>
        }
      />
      <Checkbox
        id="car-new"
        checked={state.newVehicle}
        onChange={(newVehicle) => update({ newVehicle })}
        label={
          <>
            The vehicle was new
            {small('You are its first owner. A dealer’s demo car can still count as new.')}
          </>
        }
      />
      <Checkbox
        id="car-assembly"
        checked={state.usAssembly}
        onChange={(usAssembly) => update({ usAssembly })}
        label={
          <>
            Final assembly was in the United States
            {small('Not the same as an American brand: it depends on the plant.')}
          </>
        }
      />
      <Checkbox
        id="car-personal"
        checked={state.personalUse}
        onChange={(personalUse) => update({ personalUse })}
        label={
          <>
            It’s mostly for personal use
            {small('More than half the time, by you, your spouse or a relative.')}
          </>
        }
      />
      <p className="pt-1 text-xs leading-5 text-fg-subtle">
        The window sticker names the assembly point, or{' '}
        <ExternalLink href={VIN_DECODER}>NHTSA’s VIN decoder</ExternalLink> shows the plant. You
        don’t need to give the VIN here, only on your tax return.
      </p>
    </fieldset>
  );
}

function Explanation({ result }: { result: CarLoanResult }) {
  const { chosen, blocked, split } = result;
  const { line, change, interest, year } = chosen;
  const quiet = quietReason(result);
  if (blocked) return <>You can’t deduct this interest: {BLOCKED_REASON[blocked]}.</>;
  if (quiet) return <>{quiet}</>;
  if (line.deduction === 0) {
    if (line.phaseOut > 0) {
      return (
        <>
          You have no deduction for {year}: at your income, the phase-out takes all{' '}
          {usd(line.capped)} of it.
        </>
      );
    }
    return <>You have no interest to deduct for {year}.</>;
  }
  const deduct = (
    <>
      Interest for {year} comes to {usd(interest)}, and you can deduct{' '}
      {line.deduction === interest ? 'all of it' : usd(line.deduction)}
      {split && line.deduction !== interest && ', the part that counts'}.
    </>
  );
  if (change.saved === 0) {
    return (
      <>
        {deduct} Your taxable income is already {usd(change.before.taxable)}, so it saves no federal
        income tax.
      </>
    );
  }
  return (
    <>
      {deduct} Your federal income tax falls from {usd(change.before.tax)} to{' '}
      <strong className="font-semibold text-fg">{usd(change.after.tax)}</strong>.
    </>
  );
}

function Breakdown({ result }: { result: CarLoanResult }) {
  const { chosen, years, total, loan } = result;
  if (!loan) {
    return (
      <TaxComparison year={chosen.year} change={chosen.change} withLabel="With the deduction" />
    );
  }
  if (years.length === 0) return null;
  return (
    <CompareTable
      caption="Year by year"
      columns={['Interest paid', 'Deduction', 'Tax saved']}
      rows={[
        ...years.map((y) => ({
          label: y.year,
          values: [usd(y.interest), usd(y.line.deduction), usd(y.change.saved)],
        })),
        ...(years.length > 1
          ? [
              {
                label: 'In all',
                values: [usd(total.interest), usd(total.deduction), usd(total.saved)],
                strong: true,
              },
            ]
          : []),
      ]}
    />
  );
}

function phaseOutNote({ chosen, joint }: CarLoanResult): ReactNode {
  const { line } = chosen;
  const notes: string[] = [];
  if (line.amount > line.limit) {
    notes.push(`${usd(line.amount - line.limit)} is over the $10,000 limit for a tax return.`);
  }
  if (line.phaseOut > 0) {
    const threshold = joint ? RULE.threshold.joint : RULE.threshold.single;
    notes.push(
      `${usd(line.phaseOut)} lost to the income phase-out: ${usd(RULE.perThousand * 100)} for each $1,000 (or part of $1,000) of MAGI over ${usd(threshold * 100)}.`,
    );
  }
  return notes.length > 0 ? notes.join(' ') : undefined;
}

function Meters({ result }: { result: CarLoanResult }) {
  const { chosen, split, blocked } = result;
  const { line } = chosen;
  return (
    <div className="space-y-4">
      {split && (
        <LimitMeter
          label="Part of the loan that counts"
          value={
            <>
              {usd(split.amount - split.excluded)}
              <span className="font-normal text-fg-muted"> of {usd(split.amount)}</span>
            </>
          }
          used={split.amount - split.excluded}
          limit={split.amount}
          note={`So ${formatPercent(((split.amount - split.excluded) / split.amount) * 100, 1)} of every interest payment counts.`}
        />
      )}
      {blocked ? (
        <LimitMeter label="Car loan interest" value="Not claimable" used={0} limit={0} />
      ) : (
        <LimitMeter
          label={`Deduction for ${chosen.year}`}
          value={
            <>
              {usd(line.deduction)}
              <span className="font-normal text-fg-muted"> of {usd(line.limit)}</span>
            </>
          }
          used={line.deduction}
          lost={line.phaseOut}
          limit={line.limit}
          note={phaseOutNote(result)}
        />
      )}
    </div>
  );
}

function Notes({ result }: { result: CarLoanResult }) {
  const { chosen, loan, years, blocked } = result;
  return (
    <div className="space-y-4">
      {chosen.estimate && (
        <Alert tone="warning">
          {chosen.year} brackets and standard deduction aren’t published yet. This uses{' '}
          {Number(chosen.year) - 1}’s, so the tax figures are an estimate.
        </Alert>
      )}
      {loan && !blocked && loan.after2028 > 0 && (
        <Alert tone="info">
          Under today’s law the deduction ends with 2028. The {usd(loan.after2028)} of interest you
          pay after that isn’t deductible.
        </Alert>
      )}
      <p className="text-xs leading-5 text-fg-subtle">
        {years.length > 1 && (
          <>
            Every year uses the same MAGI and deductions
            {years.some((y) => y.estimate) && !chosen.estimate && ', and 2028 uses 2027’s brackets'}
            .{' '}
          </>
        )}
        Tips, overtime or 65 or over as well? The{' '}
        <CalculatorLink slug="no-tax-on-tips-overtime-calculator">
          tips and overtime calculator
        </CalculatorLink>{' '}
        works out all four deductions together.
      </p>
    </div>
  );
}

function Formula({ result, state }: { result: CarLoanResult; state: CarLoanInput }) {
  const { chosen, loan, split, blocked } = result;
  const { line, base, change, interest, year } = chosen;
  const steps: Step[] = [];
  if (loan) {
    const apr = formatPercent(state.rate === '' ? 0 : state.rate);
    steps.push(
      {
        label: 'Monthly payment',
        working: `${usd((state.amount || 0) * 100)} at ${apr} over ${state.term} months`,
        result: usd(loan.payment),
      },
      {
        label: `Interest paid in ${year}`,
        working: `${chosen.payments} ${chosen.payments === 1 ? 'payment' : 'payments'}, each with a twelfth of ${apr} on what is still owed`,
        result: usd(interest),
      },
    );
  }
  if (split) {
    steps.push({
      label: 'Interest that counts',
      working: `${usd(interest)} × ${usd(split.amount - split.excluded)} ÷ ${usd(split.amount)}`,
      result: usd(line.amount),
    });
  }
  steps.push({
    label: 'Deduction (Schedule 1-A, part IV)',
    working: blocked
      ? `not claimable: ${BLOCKED_REASON[blocked]}`
      : `the smaller of ${usd(line.amount)} and ${usd(line.limit)}${
          line.phaseOut > 0
            ? ` − ${usd(line.phaseOut)} (${line.steps} × ${usd(RULE.perThousand * 100)})`
            : ''
        }`,
    result: usd(line.deduction),
  });
  steps.push(...taxSteps(change, base, result.magi, line.deduction, 'it'));
  return (
    <FormulaDetails steps={steps}>
      {loan && (
        <p>
          The loan is paid back in equal monthly payments, with the interest rounded to the cent
          each month. Many lenders count interest by the day, so your statement can differ a little:
          use the lender’s figure on your return.
        </p>
      )}
      <TaxNotes year={year} status={result.status} />
    </FormulaDetails>
  );
}
