'use client';

import { useState, type ReactNode } from 'react';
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
  type BreakdownRow,
} from '@/components/calculator/Shell';
import { SourceNote } from '@/components/calculator/SourceNote';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useCalculatorState } from '@/components/calculator/useCalculatorState';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { ChoiceChips, NumberField, Segmented, TextField } from '@/components/ui/fields';
import { countChanged, hasProblem } from '@/lib/calculator/changed';
import { encodeState } from '@/lib/calculator/hash-state';
import { formatNumber } from '@/lib/calculator/format';
import {
  formatFeetInches,
  formatLength,
  METRES_PER,
  parseLength,
  parsePitch,
  type LengthUnit,
} from './lengths';
import {
  calculateRoof,
  FIELD_UNIT,
  slopeKey,
  switchKnown,
  switchUnits,
  type Known,
  type LengthField,
  type RoofInput,
  type RoofResult,
  type Units,
} from './logic';
import { PhoneLevel } from './PhoneLevel';
import { PitchTable } from './PitchTable';
import { CHECKED, IRC_SOURCE } from './rates';
import { RoofDrawing } from './RoofDrawing';
import { EXAMPLE, ROOF_ID, SCHEMA, shareable } from './state';
import {
  angleText,
  areaText,
  explanation,
  factorText,
  guidance,
  liveMessage,
  pitchText,
  roofText,
  sizeText,
  slopeText,
  squaresText,
} from './summary';

const SLUG = 'roof-pitch-calculator';

const FIELD_NAMES: Record<keyof RoofInput, string> = {
  known: 'what you know',
  units: 'units',
  pitch: 'pitch',
  angle: 'angle',
  slope: 'slope',
  rise: 'rise',
  run: 'run',
  rafter: 'rafter length',
  rafterRun: 'rafter’s run',
  shape: 'roof shape',
  width: 'building width',
  length: 'building length',
  overhang: 'overhang',
  waste: 'waste allowance',
};

const BUILDING: (keyof RoofInput)[] = ['shape', 'width', 'length', 'overhang', 'waste'];

const KNOWN_OPTIONS: { value: Known; label: string }[] = [
  { value: 'pitch', label: 'Pitch' },
  { value: 'angle', label: 'Angle' },
  { value: 'slope', label: 'Slope %' },
  { value: 'riseRun', label: 'Rise and run' },
  { value: 'rafterRun', label: 'Rafter and run' },
];

/** What each length field asks for, before anything is typed. */
const LENGTH_HINTS: Record<Units, Record<LengthField, string>> = {
  imperial: {
    rise: `How far it climbs, in inches, or feet and inches such as 1' 6".`,
    run: 'The level distance under that rise, in inches: 12 is a foot.',
    rafter: `Along the slope, in feet, or feet and inches such as 16' 9".`,
    rafterRun: 'The level distance the same rafter covers, in feet.',
    width: 'Wall to wall, across the slope, in feet.',
    length: 'Along the ridge, in feet.',
    overhang: 'Level, from the wall out to the eave, in inches: 12 is a foot.',
  },
  metric: {
    rise: 'How far it climbs, in centimetres, or metres such as 0.5 m.',
    run: 'The level distance under that rise, in centimetres: 100 is a metre.',
    rafter: 'Along the slope, in metres, or metres and centimetres such as 5 m 10 cm.',
    rafterRun: 'The level distance the same rafter covers, in metres.',
    width: 'Wall to wall, across the slope, in metres.',
    length: 'Along the ridge, in metres.',
    overhang: 'Level, from the wall out to the eave, in centimetres.',
  },
};

const PLAIN = /^\s*\d+(\.\d+)?\s*$/;

/** "Reads as 7 ft 6 in" once a length is typed as more than a plain number, or the field's hint. */
function lengthHint(state: RoofInput, field: LengthField): string {
  const text = state[field];
  const parsed = parseLength(text, FIELD_UNIT[state.units][field]);
  if (parsed && 'value' in parsed && !PLAIN.test(text))
    return `Reads as ${sizeText(parsed.value, state.units)}.`;
  return LENGTH_HINTS[state.units][field];
}

function pitchHint(text: string): string {
  const parsed = parsePitch(text);
  if (parsed && 'value' in parsed && !PLAIN.test(text))
    return `Reads as ${pitchText(parsed.value)}.`;
  return 'The rise for every 12 of run: 6 means 6 in 12.';
}

/** Where a phone reading went, so its "Estimate" label lasts until that field changes. */
type PhoneReading = { known: 'angle' | 'pitch'; text: string };

/** The exact slope behind fields a switch rounded, kept while they stay as it left them. */
type Carried = { key: string; ratio: number };

export default function RoofPitchCalculator() {
  const calc = useCalculatorState({ id: ROOF_ID, example: EXAMPLE, schema: SCHEMA });
  const { state, update } = calc;
  const [phone, setPhone] = useState<PhoneReading | null>(null);
  const [carried, setCarried] = useState<Carried | null>(null);

  const exact = carried?.key === slopeKey(state) ? carried.ratio : undefined;
  const outcome = calculateRoof(state, exact);
  const result = outcome.status === 'ok' ? outcome.result : null;
  const errors = outcome.errors;
  const fromPhone =
    phone !== null && state.known === phone.known && state[phone.known] === phone.text;

  const unit = FIELD_UNIT[state.units];
  const headlineLabel = 'Roof pitch';
  const headlineValue = result ? pitchText(result.pitch) : '—';

  // Switching what you know, or the units, rewrites the slope's fields, rounded: the exact slope
  // goes with them, so switching back and forth never drifts.
  const rewrite = (patch: Partial<RoofInput>) => {
    update(patch);
    if (result) setCarried({ key: slopeKey({ ...state, ...patch }), ratio: result.ratio });
  };

  const rejected = calc.rejected
    .map((key) => FIELD_NAMES[key as keyof RoofInput])
    .filter(Boolean)
    .join(', ');

  const lengthField = (field: LengthField, id: string, label: string, info?: ReactNode) => (
    <TextField
      id={id}
      label={label}
      info={info}
      value={state[field]}
      onChange={(value) => {
        const patch: Partial<RoofInput> = {};
        patch[field] = value;
        update(patch);
      }}
      suffix={unit[field]}
      autoComplete="off"
      spellCheck={false}
      error={errors[field]}
      hint={lengthHint(state, field)}
    />
  );

  return (
    <CalculatorRoot id={SLUG}>
      <CalculatorLayout
        inputs={
          <InputsPanel
            title="Your roof"
            isExample={calc.isExample}
            notice={
              rejected && (
                <InputsNotice>
                  Some values in the link couldn’t be used, so they show the example: {rejected}.
                </InputsNotice>
              )
            }
          >
            <div>
              <FieldLabel id="roof-units" as="span" labelId="roof-units-label" label="Units" />
              <Segmented
                label="Units"
                labelledBy="roof-units-label"
                value={state.units}
                onChange={(units) => rewrite(switchUnits(state, units))}
                options={[
                  { value: 'imperial', label: 'Feet and inches' },
                  { value: 'metric', label: 'Metres' },
                ]}
              />
            </div>

            <ChoiceChips
              id="roof-known"
              label="What do you know?"
              info="Pick the one you have. The calculator works out the others from it, and keeps the slope when you switch."
              value={state.known}
              onChange={(known) => rewrite(switchKnown(state, known, result?.ratio))}
              options={KNOWN_OPTIONS}
            />

            <PhoneLevel
              onUse={(angle) => {
                const text = String(angle);
                update({ known: 'angle', angle: text });
                setPhone({ known: 'angle', text });
              }}
              onUsePitch={(pitch) => {
                const text = String(pitch);
                update({ known: 'pitch', pitch: text });
                setPhone({ known: 'pitch', text });
              }}
            />

            {state.known === 'pitch' && (
              <TextField
                id="roof-pitch"
                label="Pitch"
                info="Builders give a roof’s slope as the rise for every 12 of run: a 6 in 12 roof climbs 6 inches for each foot across. It works the same in any unit."
                value={state.pitch}
                onChange={(pitch) => update({ pitch })}
                suffix="in 12"
                inputMode="decimal"
                autoComplete="off"
                error={errors.pitch}
                hint={pitchHint(state.pitch)}
              />
            )}
            {state.known === 'angle' && (
              <TextField
                id="roof-angle"
                label="Angle"
                info="The angle between the roof and level, from a protractor, an angle finder or the phone level."
                value={state.angle}
                onChange={(angle) => update({ angle })}
                suffix="°"
                inputMode="decimal"
                autoComplete="off"
                error={errors.angle}
                hint="From level, below 90°."
              />
            )}
            {state.known === 'slope' && (
              <TextField
                id="roof-slope"
                label="Slope"
                info="Rise ÷ run × 100, as plans and road signs give it: 50% climbs half as far as it goes across."
                value={state.slope}
                onChange={(slope) => update({ slope })}
                suffix="%"
                inputMode="decimal"
                autoComplete="off"
                error={errors.slope}
                hint="50% is 6 in 12; 100% is 45°."
              />
            )}
            {state.known === 'riseRun' && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {lengthField(
                  'rise',
                  'roof-rise',
                  'Rise',
                  'Hold a level against the roof or a rafter, measure along it, then measure straight up (or down) to the roof.',
                )}
                {lengthField('run', 'roof-run', 'Run')}
              </div>
            )}
            {state.known === 'rafterRun' && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {lengthField(
                  'rafter',
                  'roof-rafter',
                  'Rafter length',
                  'Along the top edge of one rafter, between two points whose level distance apart you also know.',
                )}
                {lengthField('rafterRun', 'roof-rafter-run', 'Run under it')}
              </div>
            )}

            <MoreOptions
              title="Building size"
              changed={countChanged(state, EXAMPLE, BUILDING)}
              problem={hasProblem(errors, BUILDING)}
            >
              <div>
                <FieldLabel
                  id="roof-shape"
                  as="span"
                  labelId="roof-shape-label"
                  label="Roof shape"
                />
                <Segmented
                  label="Roof shape"
                  labelledBy="roof-shape-label"
                  value={state.shape}
                  onChange={(shape) => update({ shape })}
                  options={[
                    { value: 'gable', label: 'Gable (two slopes)' },
                    { value: 'single', label: 'Single slope' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {lengthField(
                  'width',
                  'roof-width',
                  'Building width',
                  state.shape === 'gable'
                    ? 'Outside of wall to outside of wall, across the slopes. Each rafter covers half of it.'
                    : 'Outside of wall to outside of wall, across the slope: the rafter covers all of it.',
                )}
                {lengthField('length', 'roof-length', 'Building length')}
              </div>
              {lengthField(
                'overhang',
                'roof-overhang',
                'Overhang',
                'How far the roof runs past the wall, measured level. It is counted at the eaves and at both ends.',
              )}
              <NumberField
                id="roof-waste"
                label="Waste allowance"
                info="Extra for cutting, offcuts and the starter course. About 10% for a simple gable; more for hips, valleys and dormers."
                value={state.waste}
                suffix="%"
                step={1}
                max={100}
                onChange={(waste) => update({ waste })}
                error={errors.waste}
              />
            </MoreOptions>
          </InputsPanel>
        }
        result={
          <ResultPanel
            id="roof-result"
            label={headlineLabel}
            value={headlineValue}
            ready={result !== null}
            badges={fromPhone && <Badge tone="warning">Estimate: phone reading</Badge>}
            aside={
              result && (
                <>
                  {angleText(result.angle)} · {slopeText(result.slopePercent)} slope
                </>
              )
            }
            placeholder={
              outcome.status === 'invalid'
                ? 'Fix the highlighted field to see the pitch.'
                : 'Enter what you know about the roof to see its pitch, angle and rafter length.'
            }
            explanation={result && explanation(result)}
            breakdown={result && <Breakdown result={result} />}
            visual={
              result && (
                <div className="space-y-4">
                  <RoofDrawing result={result} />
                  <Guidance result={result} />
                  <Alert tone="warning">
                    Measure from the ground, a ladder at the eave or inside the attic. Don’t climb
                    onto a wet, icy or steep roof.
                  </Alert>
                </div>
              )
            }
            actions={
              <ResultActions
                slug={SLUG}
                resultText={() => (result ? roofText(result) : '')}
                shareHash={
                  result ? () => encodeState(ROOF_ID, SCHEMA, shareable(state)) : undefined
                }
                isExample={calc.isExample}
                onReset={calc.reset}
                undoReset={calc.undoReset}
              />
            }
            formula={result && <Formula result={result} state={state} />}
            sources={
              <SourceNote
                what="Code"
                checked={CHECKED}
                sources={[IRC_SOURCE]}
                staleAfterDays={365}
              />
            }
          />
        }
        after={
          <PitchTable
            current={result ? Math.round(result.pitch * 100) / 100 : null}
            onPick={(pitch) => update({ known: 'pitch', pitch: String(pitch) })}
          />
        }
      />

      <StickyResultBar targetId="roof-result" label={headlineLabel} value={headlineValue} />
      <LiveSummary
        message={
          result
            ? liveMessage(result)
            : outcome.status === 'invalid'
              ? 'Check the highlighted field.'
              : ''
        }
      />
    </CalculatorRoot>
  );
}

function Breakdown({ result }: { result: RoofResult }) {
  const { roof, units } = result;
  const rows: BreakdownRow[] = [
    { label: 'Angle', value: angleText(result.angle) },
    { label: 'Slope', value: slopeText(result.slopePercent), note: 'Rise ÷ run × 100' },
    {
      label: 'Slope factor',
      value: factorText(result.factor),
      note: 'Length along the slope for each 1 across',
    },
  ];
  if (roof) {
    rows.push(
      {
        label: 'Rafter length',
        value: formatLength(roof.rafter, units),
        // Feet and inches go in the note, so the narrow column keeps room for it.
        note: `${units === 'imperial' ? `${formatFeetInches(roof.rafter)}: a` : 'A'} line length, overhang included, with no allowance for the ridge board or cuts`,
        strong: true,
      },
      { label: 'Rise to the ridge', value: sizeText(roof.rise, units) },
    );
    if (roof.area !== null)
      rows.push({
        label: 'Roof area',
        value: areaText(roof.area, units),
        note: roof.shape === 'gable' ? 'Both slopes, overhangs included' : 'Overhangs included',
        strong: true,
      });
    if (roof.areaWithWaste !== null && roof.waste !== null) {
      const estimate = <Badge tone="warning">Estimate</Badge>;
      rows.push({
        label: <>With {formatNumber(roof.waste, { maxDecimals: 1 })}% for waste</>,
        value: areaText(roof.areaWithWaste, units),
        note: <>What to order {estimate}</>,
      });
      if (units === 'imperial' && roof.squares !== null)
        rows.push({
          label: 'Roofing squares',
          value: squaresText(roof.squares),
          note: <>100 sq ft each, with the waste {estimate}</>,
          strong: true,
        });
    }
  }
  return <BreakdownList rows={rows} />;
}

function Guidance({ result }: { result: RoofResult }) {
  const { title, text } = guidance(result);
  return (
    <div className="rounded-control border border-line bg-surface-2 p-4">
      <p className="font-semibold text-fg">{title}</p>
      <p className="mt-1 text-sm leading-6 text-pretty text-fg-muted">{text}</p>
      <p className="mt-2 text-xs leading-5 text-pretty text-fg-subtle">
        Low, normal and steep are a rough guide. The shingle slopes come from the 2024 International
        Residential Code, section R905.2.2, which many US states and cities adopt, often with
        changes: your local code and the shingle maker’s instructions come first.
      </p>
    </div>
  );
}

/** A length in the formula: decimal feet or metres, so the arithmetic reads in one unit. */
function inUnits(metres: number, units: Units): string {
  return units === 'imperial'
    ? `${formatNumber(metres / METRES_PER.ft, { maxDecimals: 2 })} ft`
    : `${formatNumber(metres, { maxDecimals: 3 })} m`;
}

/** A typed length in its own field's unit: "6 in", "30 cm". */
function asTyped(state: RoofInput, field: LengthField): string {
  const fieldUnit: LengthUnit = FIELD_UNIT[state.units][field];
  const parsed = parseLength(state[field], fieldUnit);
  const metres = parsed && 'value' in parsed ? parsed.value : 0;
  return `${formatNumber(metres / METRES_PER[fieldUnit], { maxDecimals: 4 })} ${fieldUnit}`;
}

function Formula({ result, state }: { result: RoofResult; state: RoofInput }) {
  const { roof, units } = result;
  const ratio = formatNumber(result.ratio, { maxDecimals: 4 });
  const steps: { label: ReactNode; working: ReactNode; result: ReactNode }[] = [];
  const source: Record<Known, string> = {
    pitch: `${formatNumber(result.pitch, { maxDecimals: 4 })} ÷ 12`,
    angle: `tan ${angleText(result.angle)}`,
    slope: `${formatNumber(result.slopePercent, { maxDecimals: 4 })}% ÷ 100`,
    riseRun: `${asTyped(state, 'rise')} ÷ ${asTyped(state, 'run')}`,
    rafterRun: `√(${asTyped(state, 'rafter')}² − ${asTyped(state, 'rafterRun')}²) ÷ ${asTyped(state, 'rafterRun')}`,
  };
  steps.push({ label: 'Rise ÷ run', working: source[result.known], result: ratio });
  if (result.known !== 'pitch')
    steps.push({ label: 'Pitch', working: `${ratio} × 12`, result: pitchText(result.pitch) });
  if (result.known !== 'angle')
    steps.push({ label: 'Angle', working: `atan ${ratio}`, result: angleText(result.angle) });
  if (result.known !== 'slope')
    steps.push({
      label: 'Slope',
      working: `${ratio} × 100`,
      result: slopeText(result.slopePercent),
    });
  steps.push({
    label: 'Slope factor',
    working: `√(1 + ${ratio}²)`,
    result: factorText(result.factor),
  });
  if (roof) {
    if (roof.shape === 'gable')
      steps.push({
        label: 'Run under each rafter',
        working: `${inUnits(roof.width, units)} ÷ 2`,
        result: inUnits(roof.run, units),
      });
    steps.push(
      {
        label: 'Rafter length',
        working: `(${inUnits(roof.run, units)} + ${inUnits(roof.overhang, units)} overhang) × ${factorText(result.factor)}`,
        result: formatLength(roof.rafter, units),
      },
      {
        label: 'Rise to the ridge',
        working: `${inUnits(roof.run, units)} × ${ratio}`,
        result: inUnits(roof.rise, units),
      },
    );
    if (roof.area !== null && roof.length !== null)
      steps.push({
        label: 'Roof area',
        working: `${roof.shape === 'gable' ? '2 × ' : ''}${formatLength(roof.rafter, units)} × (${inUnits(roof.length, units)} + 2 × ${inUnits(roof.overhang, units)})`,
        result: areaText(roof.area, units),
      });
    if (roof.area !== null && roof.areaWithWaste !== null && roof.waste !== null)
      steps.push({
        label: 'With the waste allowance',
        working: `${areaText(roof.area, units)} × ${formatNumber(1 + roof.waste / 100, { maxDecimals: 3 })}`,
        result: areaText(roof.areaWithWaste, units),
      });
    if (units === 'imperial' && roof.areaWithWaste !== null && roof.squares !== null)
      steps.push({
        label: 'Roofing squares',
        working: `${areaText(roof.areaWithWaste, units)} ÷ 100 sq ft`,
        result: squaresText(roof.squares),
      });
  }
  return (
    <FormulaDetails steps={steps}>
      <p>
        Pitch here is rise over run, as builders use it. Each step shows rounded figures; the answer
        uses the exact ones.
      </p>
      {roof && (
        <p>
          The rafter is the line from the ridge to the tip of the eave, measured along the slope.
          Cut lengths are a little different: take off half the ridge board and allow for the cuts.
          The area counts the overhang at the eaves and at both gable ends.
        </p>
      )}
    </FormulaDetails>
  );
}
