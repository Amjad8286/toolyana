'use client';

import type { ReactNode } from 'react';
import { CalculatorLink } from '@/components/calculator/CalculatorLink';
import { CompareTable } from '@/components/calculator/CompareTable';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { ResultActions } from '@/components/calculator/ResultActions';
import {
  BreakdownList,
  CalculatorLayout,
  CalculatorRoot,
  FormulaDetails,
  InputsNotice,
  InputsPanel,
  MoreOptions,
  ResultPanel,
  TablePanel,
  type BreakdownRow,
  type Step,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, MoneyField, NumberField, Segmented } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { toMinor } from '@/lib/calculator/money';
import { exact, rupees } from '@/lib/india-tax/text';
import {
  calculateGratuity,
  type GratuityErrors,
  type GratuityInput,
  type GratuityResult,
} from './logic';
import { CHECKED, SOURCES } from './rates';
import { EXAMPLE, GRATUITY_ID, SCHEMA } from './state';
import { gratuityText, headline, servedText, serviceText, wageName } from './summary';

const SLUG = 'gratuity-calculator';

const FIELD_NAMES: Record<keyof GratuityInput, string> = {
  basic: 'basic pay',
  total: 'all pay',
  years: 'years',
  months: 'months',
  job: 'type of job',
  ending: 'why the job ends',
  covered: 'employer’s size',
  offered: 'what the employer pays',
  earlier: 'earlier gratuity',
};

const lakh = (rupeeAmount: number) => `₹${rupeeAmount / 100_000} lakh`;

export default function GratuityCalculator() {
  const calc = useCalculatorState({ id: GRATUITY_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  const outcome = calculateGratuity(state);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: GratuityErrors = outcome.status === 'invalid' ? outcome.errors : {};
  const { label, value } = headline(result);

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof GratuityInput])
    .filter(Boolean)
    .join(', ');

  const more: (keyof GratuityInput)[] = state.covered ? ['offered', 'earlier'] : ['earlier'];
  const offered = (
    <MoneyField
      id="grat-offered"
      label="What the employer pays"
      currency="INR"
      value={state.offered}
      onChange={(amount) => update({ offered: amount })}
      error={errors.offered}
      hint={
        state.covered
          ? 'Only if it isn’t the amount the law requires.'
          : 'To see how much of it is tax-free.'
      }
    />
  );

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Pay and service"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <MoneyField
              id="grat-basic"
              label={state.covered ? 'Last monthly basic pay and DA' : wageName(false)}
              info={
                state.covered
                  ? 'Basic pay plus dearness allowance for the last month, before any deduction. HRA, conveyance, bonus, overtime and commission are not part of it.'
                  : 'For an employer outside the gratuity law, tax uses the average of the ten months before the month the job ended. DA counts if the terms of employment say it does.'
              }
              currency="INR"
              value={state.basic}
              onChange={(basic) => update({ basic })}
              error={errors.basic}
            />
            {state.covered && (
              <MoneyField
                id="grat-total"
                label="All pay for that month (optional)"
                info="Basic, DA, HRA, other allowances, bonus and the employer’s PF. Since 21 November 2025, the law counts at least half of all this as the wage."
                currency="INR"
                value={state.total}
                onChange={(total) => update({ total })}
                error={errors.total}
                hint="Needed only if basic and DA are less than half of it."
              />
            )}
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                id="grat-years"
                label="Years of service"
                value={state.years}
                onChange={(years) => update({ years })}
                step={1}
                max={60}
                error={errors.years}
              />
              <NumberField
                id="grat-months"
                label="And months"
                value={state.months}
                onChange={(months) => update({ months })}
                step={1}
                max={11}
                error={errors.months}
                hint="6 months and some days? Enter 7."
              />
            </div>
            <div>
              <FieldLabel
                id="grat-job"
                as="span"
                labelId="grat-job-label"
                label="Type of job"
                info="A fixed term has an end date in the contract itself. Work through a contractor counts as permanent here: it takes five years, and the contractor pays."
              />
              <Segmented
                label="Type of job"
                labelledBy="grat-job-label"
                value={state.job}
                onChange={(job) => update({ job })}
                options={[
                  { value: 'permanent', label: 'Permanent' },
                  { value: 'fixed', label: 'Fixed term' },
                ]}
              />
            </div>
            <div>
              <FieldLabel
                id="grat-ending"
                as="span"
                labelId="grat-ending-label"
                label="Why it ends"
                info="Leaving covers resigning, retiring, being let go and the end of a fixed term. Disability means an accident or illness that stops someone doing the work they did."
              />
              <Segmented
                label="Why it ends"
                labelledBy="grat-ending-label"
                value={state.ending}
                onChange={(ending) => update({ ending })}
                options={[
                  { value: 'leaving', label: 'Leaving' },
                  { value: 'disablement', label: 'Disability' },
                  { value: 'death', label: 'Death' },
                ]}
              />
            </div>
            <Checkbox
              id="grat-covered"
              checked={state.covered}
              onChange={(covered) => update({ covered })}
              label={
                <>
                  The employer has 10 or more employees
                  <span className="block text-xs leading-5 text-fg-subtle">
                    Now or on any day in the last 12 months. Factories, mines, oilfields,
                    plantations, ports and railways count at any size.
                  </span>
                </>
              }
            />
            {!state.covered && offered}
            <MoreOptions
              changed={countChanged(state, EXAMPLE, more)}
              problem={hasProblem(errors, more)}
            >
              {state.covered && offered}
              <MoneyField
                id="grat-earlier"
                label="Gratuity that was tax-free before"
                info="From earlier jobs. For gratuity outside the law, it comes off the ₹20 lakh that can be tax-free in a lifetime."
                currency="INR"
                value={state.earlier}
                onChange={(earlier) => update({ earlier })}
                error={errors.earlier}
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="grat-result"
            label={label}
            value={value}
            ready={result !== null}
            aside={result && <Aside result={result} />}
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see the gratuity.'
                : 'Enter the basic pay and the years of service to see the gratuity.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <Breakdown result={result} />}
            visual={
              result && (
                <div className="space-y-4 empty:hidden">
                  <Notes result={result} />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? gratuityText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} />}
            sources={
              <SourceNote
                what="Rules"
                checked={CHECKED}
                sources={[SOURCES.code, SOURCES.rules, SOURCES.answers, SOURCES.act]}
              />
            }
          />
        }
        after={result && result.rows.length > 0 ? <YearsTable result={result} /> : undefined}
      />

      <StickyResultBar targetId="grat-result" label={label} value={value} />
      <LiveSummary
        message={
          result
            ? `${label}: ${value}.${
                result.entered && result.tax.taxable > 0
                  ? ` ${rupees(result.tax.taxable)} of what is paid is taxable.`
                  : ''
              }`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function Aside({ result }: { result: GratuityResult }) {
  const { due, paid, entered, tax } = result;
  if (paid === 0) return null;
  if (!entered) return <>All of it tax-free</>;
  const of = due > 0 ? `The employer pays ${rupees(paid)}: ` : '';
  if (tax.taxable === 0) return <>{of}all of it tax-free</>;
  return (
    <>
      {of}
      {rupees(tax.taxable)} of it taxable
    </>
  );
}

/** What isn't due, and why; or how the service was counted. */
function Explanation({ result }: { result: GratuityResult }): ReactNode {
  const { rules, reason, ending, service, countedMonths, perYear, cut, formula, entered } = result;
  const served = servedText(result);
  const limit = rules.partYearOverMonths;
  if (reason === 'notCovered') {
    return entered
      ? 'The law requires nothing from an employer this size. What it pays by contract or by choice is tax-free up to a limit.'
      : 'The law requires nothing from an employer this size. If it pays by contract or by choice, enter the amount to see how much is tax-free.';
  }
  if (reason === 'under5') {
    return `Leaving a permanent job takes ${rules.minYears} years of service, and this is ${served}. The employer may still pay by contract or by choice.`;
  }
  if (reason === 'fixedUnder1') {
    return `A fixed-term job takes one year of service, and this is ${served}.`;
  }
  if (reason === 'sixMonths') {
    return `After a disability no minimum applies, but part of a year counts only when it is over ${limit} months.`;
  }

  const each = `15 days’ wages, ${rupees(perYear)},`;
  const capped =
    cut > 0
      ? ` That comes to ${rupees(formula)}, and the law stops at ${lakh(rules.ceiling)}.`
      : '';
  if (ending === 'death') {
    return `${each} for a full year. After a death every month counts, so this is for ${served}.${capped}`;
  }
  const extra =
    service.months === 0
      ? ''
      : service.months > limit
        ? ` The last ${serviceText(service.months)} count as a year because they are over ${limit} months.`
        : ` The last ${serviceText(service.months)} ${service.months === 1 ? 'doesn’t' : 'don’t'} count: part of a year has to be over ${limit} months.`;
  return `${each} for each of ${serviceText(countedMonths)}.${extra}${capped}`;
}

function Breakdown({ result }: { result: GratuityResult }) {
  const { rules, wage, reason, perYear, countedMonths, cut, formula, due, paid, entered, tax } =
    result;
  const rows: BreakdownRow[] = [];
  if (due > 0) {
    rows.push(
      {
        label: 'Monthly wage',
        value: rupees(wage.used),
        note: wage.raised
          ? `Half of all pay, as basic and DA are only ${rupees(wage.basic)}`
          : undefined,
      },
      { label: 'For each year', value: rupees(perYear), note: 'Wage × 15 ÷ 26' },
      { label: 'Service that counts', value: serviceText(countedMonths) },
    );
    if (cut > 0) {
      rows.push(
        { label: 'By the formula', value: rupees(formula) },
        { label: `Above the ${lakh(rules.ceiling)} limit`, value: `−${rupees(cut)}` },
      );
    }
    rows.push({ label: 'Due by law', value: rupees(due), strong: true });
  }
  if (entered) {
    rows.push({ label: 'The employer pays', value: rupees(paid) });
    if (tax.rule === 'other') {
      rows.push(
        {
          label: 'Half a month’s pay for each full year',
          value: rupees(tax.halfMonths),
          indent: true,
        },
        {
          label: 'Lifetime limit',
          note:
            tax.limitLeft < toMinor(rules.otherTaxFree)
              ? `${lakh(rules.otherTaxFree)} less what was tax-free before`
              : undefined,
          value: rupees(tax.limitLeft),
          indent: true,
        },
      );
    }
    rows.push(
      {
        label: 'Tax-free',
        note: tax.rule === 'other' ? 'The least of these' : 'Up to what the law requires',
        value: rupees(tax.free),
      },
      { label: 'Taxable', value: rupees(tax.taxable), strong: true },
    );
  }
  if (rows.length === 0) return null;
  return (
    <>
      {reason !== null && entered && (
        <p className="mb-1 text-sm font-semibold text-fg">Tax on what is paid</p>
      )}
      <BreakdownList rows={rows} />
    </>
  );
}

function Notes({ result }: { result: GratuityResult }) {
  const { rules, ending, due, cut, shortfall, alternative, nearFive, ifEligible, tax } = result;
  return (
    <>
      {shortfall > 0 && (
        <Alert tone="warning">
          The employer pays {rupees(shortfall)} less than the law requires. Ask how it was worked
          out. If you can’t agree, the labour department’s competent authority decides, and can
          order the rest to be paid.
        </Alert>
      )}
      {nearFive && (
        <Alert tone="info">
          With 240 days worked in the last 12 months (190 where the workplace opens fewer than six
          days a week), the fifth year can count as complete. That would be {rupees(ifEligible)}.
          The High Courts of Madras, Kerala and Delhi accepted this under the earlier law; the
          Supreme Court hasn’t settled it.
        </Alert>
      )}
      {result.journalist && (
        <p className="text-sm leading-6 text-fg-muted">
          A working journalist needs {rules.minYearsJournalist} years, not {rules.minYears}. For
          one, this service comes to {rupees(ifEligible)}.
        </p>
      )}
      {alternative && (
        <Alert tone="info">
          {alternative.kind === 'prorata'
            ? `The law says a fixed term is paid “pro rata”. Read as counting every month, that gives ${rupees(alternative.amount)}. There is no official example yet, so ask the employer which reading it uses.`
            : `The law says gratuity after a death is paid “pro rata”, which is read here as counting every month. Rounding the last year up, as for people who leave, gives ${rupees(alternative.amount)}. There is no official example yet.`}
        </Alert>
      )}
      {cut > 0 && (
        <p className="text-sm leading-6 text-fg-muted">
          A contract or company policy can give more than {lakh(rules.ceiling)}. The part above it
          is taxable.
        </p>
      )}
      {tax.ifCounted > 0 && (
        <Alert tone="info">
          Under the Income-tax Act, earlier gratuity uses up the {lakh(rules.otherTaxFree)} only for
          gratuity outside this law. If it were counted here too, {rupees(tax.ifCounted)} would be
          taxable: check with a tax professional.
        </Alert>
      )}
      {tax.taxable > 0 && (
        <p className="text-sm leading-6 text-fg-muted">
          The taxable part is added to the salary for the year. The{' '}
          <CalculatorLink slug="income-tax-calculator-india">income tax calculator</CalculatorLink>{' '}
          shows the tax on it.
        </p>
      )}
      {due > 0 && (
        <p className="text-sm leading-6 text-fg-muted">
          <strong className="font-semibold text-fg">Payment:</strong>{' '}
          {ending === 'death' && 'to the nominee, or to the heirs if there is none, '}
          within {rules.payWithinDays} days of becoming due. After that the employer owes interest.
        </p>
      )}
    </>
  );
}

function YearsTable({ result }: { result: GratuityResult }) {
  const { rows, wage, rules, job } = result;
  return (
    <TablePanel
      title="After other years of service"
      note={`At ${rupees(wage.used)} a month. The last wage counts for every year, so a raise before leaving lifts the whole amount.`}
    >
      <CompareTable
        caption="Gratuity by years of service"
        hideCaption
        columns={['Gratuity']}
        rows={rows.map((row) => ({
          label: (
            <>
              {serviceText(row.years * 12)}
              {row.own && ' (this service)'}
              {row.capped && (
                <span className="block text-xs font-normal text-fg-subtle">
                  At the {lakh(rules.ceiling)} limit
                </span>
              )}
            </>
          ),
          values: [rupees(row.amount)],
          strong: row.own,
        }))}
      />
      {job === 'permanent' && (
        <p className="mt-3 text-sm leading-6 text-fg-muted">
          Before {rules.minYears} years, the law gives nothing for leaving.
        </p>
      )}
    </TablePanel>
  );
}

function Formula({ result }: { result: GratuityResult }) {
  const { rules, wage, ending, countedMonths, perYear, formula, due, cut, entered, paid, tax } =
    result;
  const { service } = result;
  const steps: Step[] = [];
  const sum = `${rupees(wage.used)} × ${rules.daysPerYear} ÷ ${rules.daysPerMonth}`;
  if (due > 0) {
    if (wage.raised) {
      steps.push({
        label: 'Wage that counts (section 2(88))',
        working: `half of ${rupees(wage.total)}`,
        result: rupees(wage.used),
      });
    }
    steps.push(
      { label: '15 days’ wages', working: sum, result: exact(perYear) },
      {
        label: `Gratuity (section 53(2))`,
        working:
          ending === 'death'
            ? `${sum} × ${countedMonths} months ÷ 12`
            : `${sum} × ${serviceText(countedMonths)}`,
        result: exact(formula),
      },
    );
    if (cut > 0) {
      steps.push({
        label: 'Limit (section 53(3))',
        working: `the smaller of ${exact(formula)} and ${lakh(rules.ceiling)}`,
        result: rupees(due),
      });
    }
  }
  if (entered && tax.rule === 'other') {
    steps.push(
      {
        label: 'Half a month’s pay for each full year',
        working: `${rupees(wage.basic)} ÷ 2 × ${serviceText(service.years * 12)}`,
        result: exact(tax.halfMonths),
      },
      {
        label: 'Tax-free (section 19, Sl. No. 6)',
        working: `the least of ${rupees(paid)}, ${rupees(tax.limitLeft)} and ${rupees(tax.halfMonths)}`,
        result: exact(tax.free),
      },
    );
  } else if (entered) {
    steps.push({
      label: 'Tax-free (section 19, Sl. No. 5)',
      working: `the smaller of ${rupees(paid)} and ${exact(due)}`,
      result: exact(tax.free),
    });
  }
  if (entered) {
    steps.push({
      label: 'Taxable',
      working: `${rupees(paid)} − ${exact(tax.free)}`,
      result: exact(tax.taxable),
    });
  }
  if (steps.length === 0) return null;
  return (
    <FormulaDetails steps={steps}>
      {due > 0 ? (
        <>
          <p>
            The law takes a month as {rules.daysPerMonth} working days. Service before 21 November
            2025, when the Code on Social Security replaced the Payment of Gratuity Act, counts in
            the same way.
          </p>
          <p>
            The Income-tax Act still names the 1972 gratuity law when it says what is tax-free. That
            is read here as the Code that replaced it.
          </p>
        </>
      ) : (
        <p>
          For gratuity the law doesn’t require, only full years count towards the tax-free part.
        </p>
      )}
    </FormulaDetails>
  );
}
