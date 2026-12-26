'use client';

import { Fragment } from 'react';
import { BreakdownBar, type BarSegment } from '@/components/calculator/BreakdownBar';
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
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { ExternalLink } from '@/components/ui/ExternalLink';
import { Checkbox, MoneyField, NumberField, SelectField } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { formatPercent } from '@/lib/calculator/format';
import {
  BIRTH_YEARS,
  calculateTrump,
  firstYears,
  getsPilot,
  MAX_INFLATION,
  MAX_RATE,
  SPREAD,
  startYear,
  type Amount,
  type TrumpErrors,
  type TrumpInput,
  type TrumpResult,
} from './logic';
import { CHECKED, HISTORY, RULES, SOURCES } from './rates';
import { EXAMPLE, SCHEMA, TRUMP_ID } from './state';
import { compactDollars, dollars, taxedParts, totalPaidIn, trumpText, yearsText } from './summary';

const SLUG = 'trump-account-calculator';

type Update = (patch: Partial<TrumpInput>) => void;

const FIELD_NAMES: Partial<Record<keyof TrumpInput, string>> = {
  born: 'year of birth',
  firstYear: 'first year',
  family: 'family money',
  employer: 'employer money',
  gift: 'gift',
  rate: 'return',
  inflation: 'inflation',
};

const MORE_OPTIONS: (keyof TrumpInput)[] = ['gift', 'inflation'];

const { yearlyLimit, employerLimit, pilot, pilotBirths, indexedFrom } = RULES.value;
const whole = (amount: number) => dollars(amount * 100);

export default function TrumpAccountCalculator() {
  const calc = useCalculatorState({ id: TRUMP_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;

  const outcome = calculateTrump(state);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors: TrumpErrors = outcome.status === 'invalid' ? outcome.errors : {};

  const headlineLabel = result
    ? `Projected balance, December 31, ${result.end}`
    : 'Projected balance';
  const headlineValue = result ? dollars(result.balance) : '—';

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof TrumpInput])
    .filter(Boolean)
    .join(', ');

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your child’s account"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <ChildFields state={state} update={update} />
            <MoneyFields state={state} update={update} errors={errors} />
            <NumberField
              id="trump-rate"
              label="Yearly return you expect"
              suffix="%"
              value={state.rate}
              onChange={(rate) => update({ rate })}
              min={0}
              max={MAX_RATE}
              step={0.5}
              error={errors.rate}
              info={
                <>
                  The money goes into index funds of mostly U.S. shares, so it can fall as well as
                  rise. Treasury looked at children born from 1926 to 2006: $1,000 put into U.S.
                  shares at birth was worth {whole(HISTORY.middle.value)} at 18 in the middle case (
                  {HISTORY.middle.rate}% a year), and {whole(HISTORY.low.value)} or less for one in
                  ten ({HISTORY.low.rate}% a year).
                </>
              }
              hint={`Before inflation. You also see ${SPREAD} points lower and higher.`}
            />
            <MoreOptions
              changed={countChanged(state, EXAMPLE, MORE_OPTIONS)}
              problem={hasProblem(errors, MORE_OPTIONS)}
            >
              <MoneyField
                id="trump-gift"
                label="One-time gift from a charity or state"
                info="Some charities, states and cities pay into the accounts of groups of children. It doesn’t count towards the yearly limit, and it is taxed when it comes out."
                currency="USD"
                decimals={0}
                value={state.gift}
                onChange={(gift) => update({ gift })}
                error={errors.gift}
              />
              <NumberField
                id="trump-inflation"
                label="Yearly inflation"
                suffix="%"
                value={state.inflation}
                onChange={(inflation) => update({ inflation })}
                min={0}
                max={MAX_INFLATION}
                step={0.1}
                error={errors.inflation}
                hint="Turns the balance into today’s money."
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="trump-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={<Badge tone="warning">Projection</Badge>}
            aside={result && <>About {dollars(result.real)} in today’s money</>}
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see the projection.'
                : 'Enter what will be paid in and the return you expect to see how the account could grow.'
            }
            explanation={result && <Explanation result={result} />}
            breakdown={result && <WhereItComesFrom result={result} />}
            visual={
              result && (
                <div className="space-y-5">
                  <TakingItOut result={result} />
                  <Claiming result={result} />
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? trumpText(result) : '')}
                shareHash={result ? calc.shareHash : undefined}
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} state={state} />}
            sources={
              <SourceNote
                checked={CHECKED}
                sources={[SOURCES.irs, SOURCES.notice, SOURCES.regulations, SOURCES.law]}
              />
            }
          />
        }
        after={
          result ? (
            <ByAge result={result} inflation={state.inflation === '' ? 0 : state.inflation} />
          ) : undefined
        }
      />

      <StickyResultBar targetId="trump-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? `${headlineLabel}: ${headlineValue}, about ${dollars(result.real)} in today’s money.`
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

/** The year of birth decides everything about time: the $1,000, the first year and the end. */
function ChildFields({ state, update }: { state: TrumpInput; update: Update }) {
  const years = firstYears(state.born);
  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          id="trump-born"
          label="Child’s year of birth"
          info="An account can be opened for a child with a Social Security number who is under 18 at the end of that year. Money can go in until December 31 of the year they turn 17."
          value={state.born}
          onChange={(born) => update({ born })}
          options={BIRTH_YEARS.map((year) => ({ value: year, label: year }))}
        />
        <SelectField
          id="trump-first"
          label="First year money goes in"
          info="Payments could start on July 4, 2026. Each one counts for the year it is made in: a payment in January counts for the new year."
          value={String(startYear(state.born, state.firstYear))}
          onChange={(firstYear) => update({ firstYear })}
          options={years.map((year) => ({ value: year, label: year }))}
        />
      </div>
      {getsPilot(state.born) ? (
        <Checkbox
          id="trump-pilot"
          checked={state.pilot}
          onChange={(value) => update({ pilot: value })}
          label={
            <>
              Add the government’s {whole(pilot)}
              <span className="block text-xs text-fg-subtle">
                For U.S. citizens, once, and only if you ask for it on Form 4547.
              </span>
            </>
          }
        />
      ) : (
        <p className="text-sm leading-6 text-fg-muted">
          The government’s {whole(pilot)} is only for children born from {pilotBirths.from} to{' '}
          {pilotBirths.to}.
        </p>
      )}
    </>
  );
}

function MoneyFields({
  state,
  update,
  errors,
}: {
  state: TrumpInput;
  update: Update;
  errors: TrumpErrors;
}) {
  const monthly = (amount: number | '') =>
    amount !== '' && amount > 0 ? `About ${dollars((amount * 100) / 12)} a month.` : undefined;
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <MoneyField
        id="trump-family"
        label="Family and friends, each year"
        info={`Up to ${whole(yearlyLimit)} a year for each child, together with employer money. The government’s ${whole(pilot)} is on top. The limit rises with inflation from ${indexedFrom}.`}
        currency="USD"
        decimals={0}
        value={state.family}
        onChange={(family) => update({ family })}
        error={errors.family}
        hint={monthly(state.family) ?? `Up to ${whole(yearlyLimit)} with employer money.`}
      />
      <MoneyField
        id="trump-employer"
        label="Employers, each year"
        info={`Some employers pay into their workers’ children’s accounts: up to ${whole(employerLimit)} a year for each employee, inside the ${whole(yearlyLimit)}. It isn’t counted as your income.`}
        currency="USD"
        decimals={0}
        value={state.employer}
        onChange={(employer) => update({ employer })}
        error={errors.employer}
        hint={monthly(state.employer) ?? 'Blank if yours doesn’t offer it.'}
      />
    </div>
  );
}

function Explanation({ result }: { result: TrumpResult }) {
  const { years, paidIn, growth, scenarios, chosen, end } = result;
  const people = paidIn.family + paidIn.employer;
  const once = [
    ...(paidIn.pilot > 0 ? [`the government’s ${dollars(paidIn.pilot)}`] : []),
    ...(paidIn.gift > 0 ? [`a gift of ${dollars(paidIn.gift)}`] : []),
  ].join(' and ');
  const paid =
    people > 0
      ? `${dollars(people)} has gone in over ${yearsText(years)}${once ? `, plus ${once}` : ''}`
      : `${once} has gone in`;
  return (
    <>
      By the end of {end}, the year your child turns 17, {paid}. At{' '}
      {formatPercent(scenarios[chosen]!.rate)} a year, growth adds{' '}
      <strong className="font-semibold text-fg">{dollars(growth)}</strong>.
    </>
  );
}

function WhereItComesFrom({ result: { paidIn, growth } }: { result: TrumpResult }) {
  const segment = (
    key: string,
    label: string,
    value: number,
    tone: BarSegment['tone'],
  ): BarSegment => ({ key, label, value, display: dollars(value), tone });
  return (
    <BreakdownBar
      label="Where the balance comes from"
      segments={[
        segment('family', 'Family and friends', paidIn.family, 'accent'),
        segment('employer', 'Employers', paidIn.employer, 'soft'),
        segment('pilot', 'Government', paidIn.pilot, 'green'),
        segment('gift', 'Gift', paidIn.gift, 'slate'),
        segment('growth', 'Growth', growth, 'warm'),
      ]}
    />
  );
}

/** The balance at each age and return, each with today's money under it. */
function ByAge({ result, inflation }: { result: TrumpResult; inflation: number }) {
  const { scenarios, chosen, later, end } = result;
  const row = (age: number, year: number, amounts: Amount[]) => ({
    label: (
      <>
        <span className="whitespace-nowrap">Age {age}</span>
        <span className="block text-xs whitespace-nowrap text-fg-subtle">end of {year}</span>
      </>
    ),
    values: amounts.map(({ balance, real }, i) => (
      <Fragment key={i}>
        {compactDollars(balance)}
        <span className="block text-xs font-normal text-fg-subtle">
          <span className="sr-only">In today’s money: </span>
          {compactDollars(real)}
        </span>
      </Fragment>
    )),
  });
  return (
    <TablePanel
      title="At other returns, and later in life"
      note={`After 17 this assumes nothing more is paid in and nothing is taken out. The small figures are in today’s money, at ${formatPercent(inflation)} inflation.`}
    >
      <CompareTable
        caption="Balance by age and yearly return"
        hideCaption
        columns={scenarios.map((s) => formatPercent(s.rate))}
        best={chosen}
        bestLabel="Yours"
        rows={[row(17, end, scenarios), ...later.map((l) => row(l.age, l.year, l.amounts))]}
      />
    </TablePanel>
  );
}

function TakingItOut({ result }: { result: TrumpResult }) {
  const { untaxed, taxed, end } = result;
  const parts = taxedParts(result);
  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-fg">If it all came out after {end}</p>
      <BreakdownList
        rows={[
          {
            label: 'Not taxed again',
            note: 'What family and friends paid in',
            value: dollars(untaxed),
          },
          {
            label: 'Taxed as income',
            note: parts ? `${parts.charAt(0).toUpperCase()}${parts.slice(1)}` : undefined,
            value: dollars(taxed),
          },
        ]}
      />
      <p className="mt-2 text-xs leading-5 text-fg-subtle">
        From January 1, {end + 1} the rules for a traditional IRA apply. Before age 59½ there is
        also a 10% additional tax, with exceptions such as college costs and up to $10,000 for a
        first home.
      </p>
    </div>
  );
}

function Claiming({ result }: { result: TrumpResult }) {
  return (
    <Alert tone="info" title="Claim the account first">
      Treasury has been opening accounts for eligible children since October 1, 2026. Until you
      claim and activate yours in the Trump Accounts app, family and employers can’t pay in.
      {result.paidIn.pilot > 0 &&
        ` You also have to ask for the ${dollars(result.paidIn.pilot)}: it doesn’t come by itself.`}{' '}
      <ExternalLink href={SOURCES.irs.href}>How to claim it, on IRS.gov</ExternalLink>
    </Alert>
  );
}

function Formula({ result, state }: { result: TrumpResult; state: TrumpInput }) {
  const { first, end, years, yearly, paidIn, scenarios, chosen, balance, real } = result;
  const growthFactor = Number((1 + scenarios[chosen]!.rate / 100).toFixed(5));
  const inflation = state.inflation === '' ? 0 : state.inflation;
  const once = paidIn.pilot + paidIn.gift;
  return (
    <FormulaDetails
      steps={[
        {
          label: 'Years of payments',
          working: `${first} to ${end}, the year your child turns 17`,
          result: String(years),
        },
        {
          label: 'Paid in',
          working: `${years} × ${dollars(yearly)}${paidIn.pilot > 0 ? ` + ${dollars(paidIn.pilot)}` : ''}${
            paidIn.gift > 0 ? ` + ${dollars(paidIn.gift)}` : ''
          }`,
          result: dollars(totalPaidIn(result)),
        },
        {
          label: `Balance on December 31, ${end}`,
          working: `start with ${dollars(yearly + once)} at the end of ${first}, then each year × ${growthFactor}${
            yearly > 0 ? ` + ${dollars(yearly)}` : ''
          }`,
          result: dollars(balance),
        },
        {
          label: 'In today’s money',
          working: (
            <>
              {dollars(balance)} ÷ {Number((1 + inflation / 100).toFixed(5))}
              <sup>{years}</sup>
            </>
          ),
          result: dollars(real),
        },
        {
          label: 'Taxed when it comes out',
          working: `${dollars(balance)} − ${dollars(result.untaxed)} from family and friends`,
          result: dollars(result.taxed),
        },
      ]}
    >
      <p>
        Each year’s money counts from December 31, so paying in earlier in the year would give a
        little more. The return is the same every year here. Real returns jump around, and a bad few
        years near the end can cost a lot.
      </p>
      <p>
        The yearly limits rise with inflation from {indexedFrom}; this keeps today’s. Not covered:
        fund fees (0.1% a year at most, so take them off your return) and state taxes.
      </p>
    </FormulaDetails>
  );
}
